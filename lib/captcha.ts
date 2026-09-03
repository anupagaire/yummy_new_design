// lib/captcha.ts
//
// Handles the full captcha flow:
//   1. fetch which provider(s) the backend has configured
//   2. get a token from the preferred provider (Turnstile first, reCAPTCHA fallback)
//   3. verify it with our backend to get a signed captcha_token
//   4. cache that captcha_token for reuse (5 min server-side TTL, 4 min client cache)
//
// The `action` param (e.g. "register", "contact", "order") is passed through
// to reCAPTCHA v3's execute() for better per-action bot scoring, and to
// Turnstile's render() options where supported.
const API_BASE = process.env.NEXT_PUBLIC_API_URL
  ? `${process.env.NEXT_PUBLIC_API_URL}/api/v1`
  : '/api/v1';
// const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

export interface CaptchaProviders {
  recaptcha_site_key?: string; // present if reCAPTCHA is configured
  turnstile_site_key?: string; // present if Turnstile is configured
}


interface CaptchaSession {
  token: string;
  expiresAt: number; // timestamp in ms
}

// Cache keyed by action — "register" and "order" tokens shouldn't collide.
const sessions = new Map<string, CaptchaSession>();
let providersPromise: Promise<CaptchaProviders> | null = null;

async function fetchCaptchaProviders(): Promise<CaptchaProviders> {
  const res = await fetch(`${API_BASE}/captcha/site-key/`);
  return res.json();
}

/** Fetch available providers — cached after the first call. */
async function getProviders(): Promise<CaptchaProviders> {
  if (!providersPromise) {
    providersPromise = fetchCaptchaProviders();
  }
  return providersPromise;
}

function loadRecaptchaScript(siteKey: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.grecaptcha !== 'undefined') {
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

let turnstileScriptLoading = false;

function loadTurnstileScript(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.turnstile !== 'undefined') {
      resolve();
      return;
    }
    // Prevent loading the script multiple times
    if (turnstileScriptLoading) {
      const check = () => {
        if (typeof window.turnstile !== 'undefined') resolve();
        else setTimeout(check, 50);
      };
      check();
      return;
    }
    turnstileScriptLoading = true;
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    document.head.appendChild(script);
  });
}

/**
 * Returns a valid captcha token for the given action.
 * - If we already have a non-expired token for this action, returns it.
 * - Otherwise, gets a fresh token from an available provider (Turnstile
 *   preferred — unlimited quota — falling back to reCAPTCHA) and verifies
 *   it with our backend.
 *
 * The backend auto-detects which provider sent the token.
 */
export async function getCaptchaToken(action: string = 'submit'): Promise<string> {
  const cached = sessions.get(action);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.token;
  }

  const providers = await getProviders();
  let providerToken: string;

  // Prefer Turnstile if available (unlimited quota), fall back to reCAPTCHA
  if (providers.turnstile_site_key) {
    await loadTurnstileScript();
    providerToken = await new Promise<string>((resolve, reject) => {
      const container = document.createElement('div');
      container.style.cssText = 'position:fixed;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;';
      document.body.appendChild(container);
      // Timeout after 15 seconds — Turnstile can be slow on mobile/slow connections
      const timeoutId = setTimeout(() => {
        try { window.turnstile?.remove(widgetId); } catch {}
        try { document.body.removeChild(container); } catch {}
        reject(new Error('Captcha timed out. Please try again.'));
      }, 15000);
      let widgetId = '';
      try {
        widgetId = window.turnstile!.render(container, {
          sitekey: providers.turnstile_site_key!,
          callback: (token: string) => {
            clearTimeout(timeoutId);
            try { window.turnstile?.remove(widgetId); } catch {}
            try { document.body.removeChild(container); } catch {}
            resolve(token);
          },
        });
      } catch (err) {
        clearTimeout(timeoutId);
        try { window.turnstile?.remove(widgetId); } catch {}
        try { document.body.removeChild(container); } catch {}
        reject(err);
      }
    });
  } else if (providers.recaptcha_site_key) {
    await loadRecaptchaScript(providers.recaptcha_site_key);
    await new Promise<void>((resolve) => window.grecaptcha!.ready(() => resolve()));
    providerToken = await window.grecaptcha!.execute(providers.recaptcha_site_key, {
      action,
    });
  } else {
    throw new Error('No CAPTCHA provider is configured on the server.');
  }

  // Verify with our backend (sends "token" field — backend auto-detects provider)
  const res = await fetch(`${API_BASE}/captcha/verify/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: providerToken }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'CAPTCHA verification failed');
  }

  const data = await res.json();

  // Cache for 5 minutes (use 4 min buffer to be safe)
  sessions.set(action, {
    token: data.captcha_token,
    expiresAt: Date.now() + 4 * 60 * 1000,
  });

  return data.captcha_token;
}

export function clearCaptchaSession(action?: string): void {
  if (action) sessions.delete(action);
  else sessions.clear();
}

/**
 * Pre-fetch a captcha token so it's ready when the user clicks submit.
 * Call this when the order drawer opens — the token is cached and reused.
 */
export async function prefetchCaptchaToken(action: string = 'submit'): Promise<void> {
  const cached = sessions.get(action);
  if (cached && Date.now() < cached.expiresAt) return;
  try {
    await getCaptchaToken(action);
  } catch {
    // Silently ignore — will retry at submit time
  }
}