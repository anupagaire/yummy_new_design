'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearCaptchaSession,
  getCaptchaProviders,
  loadTurnstileScript,
  registerVisibleWidget,
  rejectVisibleCaptcha,
  settleVisibleCaptcha,
  unregisterVisibleWidget,
  type VisibleCaptchaWidget,
} from '@/lib/captcha';

type CaptchaStatus =
  | 'loading'     // script/widget not ready yet
  | 'ready'       // the visitor can solve it
  | 'verified'    // solved — `getCaptchaToken` can take it from here
  | 'expired'     // Turnstile dropped the token (5 minutes)
  | 'error'       // the challenge could not load/run
  | 'unavailable'; // only reCAPTCHA is configured — nothing visible to show

/**
 * The visible CAPTCHA for a form.
 *
 * Renders the ordinary Cloudflare Turnstile box (the "Verify you are human"
 * widget) next to the submit button, so the visitor can see what is being asked
 * and decide when to answer it. The form itself needs no extra wiring: solving
 * the widget hands its token to `getCaptchaToken(action)` — the same call the
 * form already makes — which exchanges it for the signed server token on submit.
 *
 * Previously every form raced an invisible 1×1 widget against a 15-second timer,
 * which is where "Captcha timed out. Please try again." came from: nothing was
 * on screen to solve, and nothing on screen to retry. Here the visitor owns the
 * interaction, the expiry/reset is an offered button, and a form that never
 * mounts this component keeps the old invisible behaviour untouched.
 *
 * `action` must match the action the form passes to `getCaptchaToken(…)`
 * ("register", "contact", "order", "review_submit", …), because that string is
 * what links this widget to that submit.
 */
export default function CaptchaField({
  action,
  className = '',
}: {
  action: string;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string>('');
  const widgetRef = useRef<VisibleCaptchaWidget | null>(null);
  /** False once this widget unmounts, so a late async step stops writing state. */
  const aliveRef = useRef(true);
  const [status, setStatus] = useState<CaptchaStatus>('loading');
  const [detail, setDetail] = useState('');

  const mount = useCallback(async () => {
    const widget = widgetRef.current;
    if (!widget || !aliveRef.current) return;

    // NOTE: no `setState` before the first `await` — a synchronous update in an
    // effect body is a cascading render, and the loading state is already what
    // the first render shows anyway.
    let providers;
    try {
      providers = await getCaptchaProviders();
    } catch {
      if (!aliveRef.current) return;
      // The server could not tell us which provider to use. Hand the action
      // back so `getCaptchaToken` can try its own path instead of leaving a
      // submit waiting on a widget that will never appear.
      unregisterVisibleWidget(action);
      setStatus('error');
      setDetail('Could not load the verification. Please try again.');
      return;
    }

    if (!aliveRef.current) return;
    setDetail('');

    const siteKey = providers.turnstile_site_key;
    if (!siteKey) {
      // Only reCAPTCHA is configured, and reCAPTCHA v3 has no visible widget —
      // `getCaptchaToken` gets its token in the background as it always did.
      unregisterVisibleWidget(action);
      setStatus('unavailable');
      return;
    }

    try {
      await loadTurnstileScript();
    } catch {
      // The script is unreachable (offline, blocked). Hand the action back so
      // the submit can still proceed through the other provider.
      unregisterVisibleWidget(action);
      if (aliveRef.current) {
        setStatus('error');
        setDetail('Could not load the verification. Please try again.');
      }
      return;
    }
    if (!aliveRef.current || !containerRef.current) return;

    try {
      window.turnstile?.remove(widgetIdRef.current);
    } catch {
      /* the widget is already gone */
    }

    widgetIdRef.current = window.turnstile!.render(containerRef.current, {
      sitekey: siteKey,
      theme: 'light',
      callback: (token: string) => {
        widget.providerToken = token;
        // A new token supersedes any cached signed token for this action.
        clearCaptchaSession(action);
        setStatus('verified');
        setDetail('');
        settleVisibleCaptcha(action, token);
      },
      'expired-callback': () => {
        widget.providerToken = undefined;
        clearCaptchaSession(action);
        setStatus('expired');
        setDetail('The verification expired. Please verify again.');
      },
      'error-callback': () => {
        widget.providerToken = undefined;
        setStatus('error');
        setDetail('The verification failed. Please try again.');
        rejectVisibleCaptcha(
          action,
          'The verification failed. Please try again.',
        );
      },
    });
    setStatus('ready');
  }, [action]);

  useEffect(() => {
    aliveRef.current = true;
    const widget = registerVisibleWidget(action);
    widgetRef.current = widget;

    // Next tick, not synchronously: the widget attaches to a real DOM node,
    // and deferring keeps the first render free of a cascading state update.
    const kickoff = window.setTimeout(() => { void mount(); }, 0);

    return () => {
      window.clearTimeout(kickoff);
      aliveRef.current = false;
      widgetRef.current = null;
      try {
        window.turnstile?.remove(widgetIdRef.current);
      } catch {
        /* the widget is already gone */
      }
      widgetIdRef.current = '';
      // Rejects a submit that is waiting on a widget that has just gone away,
      // with a message the visitor can act on.
      unregisterVisibleWidget(action);
    };
  }, [action, mount]);

  // reCAPTCHA-only installs have nothing to render, and the form still works.
  if (status === 'unavailable') return null;

  const needsAttention = status === 'expired' || status === 'error';

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div ref={containerRef} className="min-h-[65px]" />
      {status === 'loading' && (
        <p className="text-xs text-gray-500">Loading verification…</p>
      )}
      {status === 'verified' && (
        <p className="text-xs text-emerald-600 font-medium">
          ✓ Verified — you can submit now.
        </p>
      )}
      {needsAttention && (
        <div className="flex items-center gap-2">
          <p className="text-xs text-amber-700">{detail}</p>
          <button
            type="button"
            onClick={() => {
              setStatus('loading');
              void mount();
            }}
            className="text-xs font-bold underline text-[#513012] hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}
      <p className="text-[11px] text-gray-500">
        Protected by Cloudflare Turnstile
      </p>
    </div>
  );
}
