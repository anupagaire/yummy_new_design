const API = process.env.NEXT_PUBLIC_API_URL;

function buildUrl(path: string) {
  const base = (API || '').replace(/\/+$/, '');       // strip trailing slash(es) from base
  const cleanPath = path.startsWith('/') ? path : `/${path}`; // ensure exactly one leading slash
  return `${base}${cleanPath}`;
}

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;
async function doRefresh(): Promise<string | null> {
  const refresh = localStorage.getItem('refresh_token');
  if (!refresh) return null;

  try {
    const res = await fetch(buildUrl('/api/v1/token/refresh/'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.access) return null;

    localStorage.setItem('access_token', data.access);
    document.cookie = `access_token=${data.access}; path=/; max-age=86400; SameSite=Lax`;
    return data.access;
  } catch {
    return null;
  }
}

export async function apiFetch(url: string, options: any = {}) {
  let token = localStorage.getItem("access_token");

  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  let res = await fetch(buildUrl(url), {
    ...options,
    headers,
  });

  // ✅ Token expired → refresh and retry
  if (res.status === 401 && !url.includes('/auth/refresh/') && !url.includes('/token/refresh/')) {
    console.log('🔄 401 detected, refreshing token...');

    // Prevent multiple simultaneous refresh attempts
    if (isRefreshing && refreshPromise) {
      console.log('⏳ Already refreshing, waiting...');
      await refreshPromise;
    } else {
      isRefreshing = true;

      refreshPromise = doRefresh();
      const newToken = await refreshPromise;
      isRefreshing = false;
      refreshPromise = null;

      if (!newToken) {
        console.error('❌ Refresh failed, redirecting to login');
        localStorage.clear();
        document.cookie = 'access_token=; path=/; max-age=0';
        document.cookie = 'role=; path=/; max-age=0';
        window.location.href = '/login';
        return new Response(null, { status: 401 });
      }

      token = newToken;
    }

    console.log('🔄 Retrying request with new token...');

    const retryHeaders = {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      Authorization: `Bearer ${token}`,
      ...options.headers,
    };

    res = await fetch(buildUrl(url), {
      ...options,
      headers: retryHeaders,
    });
  }

  return res;
}