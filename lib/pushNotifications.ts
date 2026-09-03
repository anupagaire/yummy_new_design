const devLog = (...args: unknown[]) => { if (process.env.NODE_ENV === 'development') console.log(...args); };
// lib/pushNotifications.ts
import { apiFetch } from '@/lib/api';

function isPushSupported(): boolean {
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window;
  if (!supported) {
    devLog('[Push] Not supported in this browser');
  }
  return supported;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((ch) => ch.charCodeAt(0)));
}

const VAPID_KEY_CACHE_KEY = 'push_vapid_public_key';
// Signature of the last subscription successfully POSTed to the backend, so a
// full page load doesn't re-send the same subscription every time.
const PUSH_SENT_CACHE_KEY = 'push_subscription_sent';
const PUSH_RESYNC_INTERVAL_MS = 24 * 60 * 60 * 1000; // re-sync at most once/day

async function fetchVapidPublicKey(): Promise<string | null> {
  // The VAPID key is static configuration — cache it so every page load does
  // not add a redundant API call.
  try {
    const cached = localStorage.getItem(VAPID_KEY_CACHE_KEY);
    if (cached) return cached;
    const res = await apiFetch('/api/v1/notifications/push/vapid_public_key/');
    if (!res.ok) {
      console.warn(`[Push] VAPID key fetch failed: ${res.status}`);
      return null;
    }
    const { public_key } = await res.json();
    if (!public_key) {
      console.warn('[Push] VAPID key is empty — server not configured');
      return null;
    }
    localStorage.setItem(VAPID_KEY_CACHE_KEY, public_key);
    return public_key;
  } catch (error) {
    console.warn('[Push] VAPID key fetch error:', error);
    return null;
  }
}

function subscriptionSignature(subscription: PushSubscription): string | null {
  const { endpoint, keys } = subscription.toJSON() as {
    endpoint: string;
    keys?: { p256dh?: string; auth?: string };
  };
  if (!endpoint) return null;
  return JSON.stringify({ endpoint, p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' });
}

function shouldResendSubscription(signature: string): boolean {
  try {
    const raw = localStorage.getItem(PUSH_SENT_CACHE_KEY);
    if (!raw) return true;
    const stored = JSON.parse(raw);
    if (stored?.signature !== signature) return true;
    if (typeof stored?.ts !== 'number' || Date.now() - stored.ts > PUSH_RESYNC_INTERVAL_MS) return true;
    return false;
  } catch {
    return true;
  }
}

function rememberSubscriptionSent(signature: string) {
  try {
    localStorage.setItem(PUSH_SENT_CACHE_KEY, JSON.stringify({ signature, ts: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

async function sendSubscriptionToBackend(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON() as {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  };

  const res = await apiFetch('/api/v1/notifications/push/', {
    method: 'POST',
    body: JSON.stringify({
      endpoint,
      p256dh_key: keys.p256dh,
      auth_key: keys.auth,
      user_agent: navigator.userAgent,
    }),
  });

  if (!res.ok) {
    throw new Error(`Backend rejected subscription: ${res.status}`);
  }
  return res.json();
}

function handleSubscriptionError(error: any) {
  switch (error?.name) {
    case 'NotAllowedError':
      devLog('[Push] User denied permission');
      break;
    case 'InvalidStateError':
      devLog('[Push] Already subscribed (handled elsewhere)');
      break;
    default:
      console.warn('[Push] Subscription error:', error);
  }
}

// ── Public API ─────────────────────────────────────────

export async function initPushNotifications() {
  if (!isPushSupported()) return;

  // Don't subscribe when the user hasn't decided yet / denied permission.
  // `default` is fine (subscribe() will prompt); `denied` can never work.
  if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
    devLog('[Push] Notification permission denied — cannot subscribe');
    return;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js');

    const publicKey = await fetchVapidPublicKey();
    if (!publicKey) return;

    let subscription = await registration.pushManager.getSubscription();

    // If the push service has already expired this subscription, it can
    // never deliver notifications again — replace it with a fresh one.
    if (subscription && typeof subscription.expirationTime === 'number') {
      if (subscription.expirationTime <= Date.now()) {
        console.warn('[Push] Subscription expired — re-subscribing');
        try {
          await subscription.unsubscribe();
        } catch {
          // ignore
        }
        subscription = null;
      }
    }

    // Skip the network round-trip when this exact subscription was already
    // synced to the backend recently (re-sync at most once per day). This
    // removes a redundant VAPID + POST pair on every full page load.
    const sig = subscription ? subscriptionSignature(subscription) : null;
    if (sig && !shouldResendSubscription(sig)) {
      devLog('[Push] Subscription already synced — skipping re-register');
      return;
    }

    if (subscription) {
      try {
        // Re-sync the existing subscription with the backend (endpoint may
        // have changed or the server may have dropped it).
        await sendSubscriptionToBackend(subscription);
        if (sig) rememberSubscriptionSent(sig);
        return;
      } catch (e) {
        // Backend rejected the old subscription (e.g. 410 Gone / stale
        // endpoint) — drop it and subscribe fresh instead of re-registering
        // the same dead endpoint forever.
        console.warn('[Push] Existing subscription rejected — re-subscribing', e);
        try {
          await subscription.unsubscribe();
        } catch {
          // ignore — already dead
        }
      }
    }

    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });

    await sendSubscriptionToBackend(subscription);
    const newSig = subscriptionSignature(subscription);
    if (newSig) rememberSubscriptionSent(newSig);
    devLog('[Push] Subscribed successfully');
  } catch (error) {
    handleSubscriptionError(error);
  }
}

export async function unsubscribePush() {
  if (!isPushSupported()) return;

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;

    try {
      await apiFetch('/api/v1/notifications/push/unsubscribe/', {
        method: 'POST',
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
    } catch {
    }
    try {
      localStorage.removeItem(PUSH_SENT_CACHE_KEY);
    } catch {
      // ignore storage errors
    }

    await subscription.unsubscribe();
    devLog('[Push] Unsubscribed successfully');
  } catch (error) {
    console.warn('[Push] Unsubscribe error:', error);
  }
}