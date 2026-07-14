// lib/pushNotifications.ts
import { apiFetch } from '@/lib/api';

function isPushSupported(): boolean {
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window;
  if (!supported) {
    console.log('[Push] Not supported in this browser');
  }
  return supported;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((ch) => ch.charCodeAt(0)));
}

async function fetchVapidPublicKey(): Promise<string | null> {
  try {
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
    return public_key;
  } catch (error) {
    console.warn('[Push] VAPID key fetch error:', error);
    return null;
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
      console.log('[Push] User denied permission');
      break;
    case 'InvalidStateError':
      console.log('[Push] Already subscribed (handled elsewhere)');
      break;
    default:
      console.warn('[Push] Subscription error:', error);
  }
}

// ── Public API ─────────────────────────────────────────

export async function initPushNotifications() {
  if (!isPushSupported()) return;

  try {
    const registration = await navigator.serviceWorker.register('/sw.js');

    const publicKey = await fetchVapidPublicKey();
    if (!publicKey) return;

    let subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      await sendSubscriptionToBackend(subscription);
      return;
    }

  subscription = await registration.pushManager.subscribe({
  userVisibleOnly: true,
  applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
});

    await sendSubscriptionToBackend(subscription);
    console.log('[Push] Subscribed successfully');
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

    await subscription.unsubscribe();
    console.log('[Push] Unsubscribed successfully');
  } catch (error) {
    console.warn('[Push] Unsubscribe error:', error);
  }
}