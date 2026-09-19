// lib/captcha.ts
//
// Handles the full captcha flow:
//   1. fetch which provider(s) the backend has configured
//   2. get a token from the preferred provider (a **visible** Turnstile widget
//      when the form renders one, otherwise reCAPTCHA v3 in the background)
//   3. verify it with our backend to get a signed captcha_token
//   4. cache that captcha_token for reuse (5 min server-side TTL, 4 min client cache)
//
// The `action` param (e.g. "register", "contact", "order") is passed through
// to reCAPTCHA v3's execute() for better per-action bot scoring, and it names
// the widget: `<CaptchaField action="register" />` owns "register" here.
//
// Why the visible widget exists: the hidden Turnstile widget used to render a
// 1×1 off-screen challenge and race it against a 15-second timer, so it failed
// with "Captcha timed out. Please try again." on anything slower than that — and
// the visitor could neither see what was being asked nor retry it. A form that
// renders `<CaptchaField>` gets the ordinary, visible Cloudflare Turnstile box
// instead: it says what it wants, and the visitor decides when to solve it. A
// page with no widget keeps the old invisible behaviour, so nothing regresses
// on a screen that was not migrated.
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

/**
 * How long a submit waits for the visitor to solve a *visible* widget.
 *
 * Generous on purpose (three minutes): the widget is on screen and explains
 * itself, so the wait ends when the visitor acts. The old 15-second limit on a
 * hidden widget is exactly the failure this replaced.
 */
const VISIBLE_WAIT_MS = 180_000;

/** The visible widget a form mounted for an action, if any. */
export interface VisibleCaptchaWidget {
  /**
   * Provider token from the solved widget, cleared on use/expiry. The widget
   * writes it; `getCaptchaToken` reads it and exchanges it for the signed
   * server token at submit time (a Turnstile token is single-use and expires
   * after 5 minutes, so exchanging early only burns its lifetime).
   */
  providerToken?: string;
}

const visibleWidgets = new Map<string, VisibleCaptchaWidget>();

interface Waiter {
  resolve: (token: string) => void;
  reject: (error: Error) => void;
}
const visibleWaiters = new Map<string, Waiter[]>();

export async function fetchCaptchaProviders(): Promise<CaptchaProviders> {
  const res = await fetch(`${API_BASE}/captcha/site-key/`);
  if (!res.ok) throw new Error('Could not load the CAPTCHA configuration.');
  return res.json();
}

/** Fetch available providers — cached after the first call. */
export async function getCaptchaProviders(): Promise<CaptchaProviders> {
  if (!providersPromise) {
    providersPromise = fetchCaptchaProviders();
  }
  return providersPromise;
}

/**
 * Register the widget `<CaptchaField action>` just mounted.
 *
 * Returns the shared handle the component writes its provider token into. One
 * widget per action: no current screen renders the same action twice, and
 * letting the last mount own it keeps `getCaptchaToken` unambiguous.
 */
export function registerVisibleWidget(action: string): VisibleCaptchaWidget {
  const widget: VisibleCaptchaWidget = {};
  visibleWidgets.set(action, widget);
  return widget;
}

export function unregisterVisibleWidget(action: string): void {
  visibleWidgets.delete(action);
  rejectVisibleCaptcha(action, 'The verification was closed. Please try again.');
}

/** A solved widget hands its provider token to anyone already waiting. */
export function settleVisibleCaptcha(action: string, providerToken: string): void {
  const waiters = visibleWaiters.get(action) ?? [];
  visibleWaiters.delete(action);
  waiters.forEach((waiter) => waiter.resolve(providerToken));
}

export function rejectVisibleCaptcha(action: string, message: string): void {
  const waiters = visibleWaiters.get(action) ?? [];
  visibleWaiters.delete(action);
  waiters.forEach((waiter) => waiter.reject(new Error(message)));
}

function waitForVisibleCaptcha(action: string): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      // Forget this waiter; the timer only exists to end the wait, not to keep
      // it alive after the widget produced a token.
      const pending = visibleWaiters.get(action) ?? [];
      visibleWaiters.set(
        action,
        pending.filter((waiter) => waiter.resolve !== settle),
      );
      reject(new Error('Please complete the verification above, then try again.'));
    }, VISIBLE_WAIT_MS);

    function settle(token: string) {
      clearTimeout(timeoutId);
      resolve(token);
    }

    function fail(error: Error) {
      clearTimeout(timeoutId);
      reject(error);
    }

    const pending = visibleWaiters.get(action) ?? [];
    pending.push({ resolve: settle, reject: fail });
    visibleWaiters.set(action, pending);
  });
}

/**
 * Exchange a provider token (Turnstile or reCAPTCHA) for our signed
 * captcha_token, caching it for the action.
 */
export async function exchangeCaptchaToken(
  providerToken: string,
  action: string = 'submit',
): Promise<string> {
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

export function loadRecaptchaScript(siteKey: string): Promise<void> {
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

export function loadTurnstileScript(): Promise<void> {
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
 * - Else, if the form mounted a visible `<CaptchaField>` for this action, waits
 *   for the visitor to solve it (see `VISIBLE_WAIT_MS`) and exchanges that
 *   token — the widget is on screen, so this is a conversation, not a race.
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

  // ── Visible widget path (preferred when the form renders one) ─────────
  const widget = visibleWidgets.get(action);
  if (widget) {
    // Read-and-clear first: a Turnstile token may only be verified once, so
    // the exchange below has to be its only consumer.
    const pendingToken = widget.providerToken;
    widget.providerToken = undefined;
    const token = pendingToken || (await waitForVisibleCaptcha(action));
    return exchangeCaptchaToken(token, action);
  }

  // ── Invisible fallback (no visible widget on this form) ───────────────
  const providers = await getCaptchaProviders();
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

  return exchangeCaptchaToken(providerToken, action);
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
  // A visible widget is solved by the visitor, not in the background — there is
  // nothing to pre-fetch, and trying would trip the "waiting" prompt early.
  if (visibleWidgets.has(action)) return;
  try {
    await getCaptchaToken(action);
  } catch {
    // Silently ignore — will retry at submit time
  }
}