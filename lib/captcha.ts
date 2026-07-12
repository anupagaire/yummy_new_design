// lib/captcha.ts
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface CaptchaSession {
  token: string;
  expiresAt: number;
}

let session: CaptchaSession | null = null;
let siteKeyPromise: Promise<string> | null = null;

async function getSiteKey(): Promise<string> {
  if (!siteKeyPromise) {
    siteKeyPromise = fetch(`${BASE_URL}/api/v1/captcha/site-key/`)
      .then(res => res.json())
      .then(data => data.site_key || data.key);
  }
  return siteKeyPromise;
}

function loadRecaptchaScript(siteKey: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof (window as any).grecaptcha !== 'undefined') {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = `https://www.google.com/recaptcha/api.js?render=${siteKey}`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    document.head.appendChild(script);
  });
}

export async function getCaptchaToken(action: string = 'submit'): Promise<string> {
  // Return cached token if still valid (4 min buffer)
  if (session && Date.now() < session.expiresAt) {
    return session.token;
  }

  const siteKey = await getSiteKey();
  await loadRecaptchaScript(siteKey);

  // Wait for grecaptcha to be ready
  await new Promise<void>((resolve) => {
    (window as any).grecaptcha.ready(() => resolve());
  });

  // Get reCAPTCHA v3 token from Google
  const recaptchaToken = await (window as any).grecaptcha.execute(siteKey, { action });

  // Verify with our backend
  const res = await fetch(`${BASE_URL}/api/v1/captcha/verify/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recaptcha_token: recaptchaToken }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'reCAPTCHA verification failed');
  }

  const data = await res.json();
  
  // Cache for 4 minutes to be safe (token is valid for 5 mins)
  session = {
    token: data.captcha_token,
    expiresAt: Date.now() + 4 * 60 * 1000, 
  };

  return data.captcha_token;
}

export function clearCaptchaSession() {
  session = null;
}