'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { resolveGoSSEBase } from '@/lib/sse';
import { clearApiCache } from '@/lib/api';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

type EventHandler = (data: unknown) => void;

interface RealtimeContextValue {
  /** Subscribe to a named SSE event. Returns an unsubscribe function. */
  subscribe: <T = unknown>(event: string, handler: (data: T) => void) => () => void;
  /** Whether the underlying EventSource is currently open. */
  connected: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

// SSE events that indicate backend state changed and the lightweight REST GET
// cache should be invalidated. Heartbeats (and comments) must NOT bust the
// cache — on the Django fallback stream a heartbeat arrives every ~2s and
// would otherwise wipe the 5s GET cache constantly, causing a request storm.
const CACHE_BUSTING_EVENTS = new Set([
  'notification',
  'order_created',
  'order_updated',
  // A finished "Test all" has just written every camera's last_ok/last_error, so
  // the refetch the handler kicks off must not be answered from the 5s GET cache
  // with the pre-check statuses.
  'camera_check_done',
]);

/**
 * One shared Server-Sent Events connection for the whole app.
 *
 * Previously every component (notification bell, orders page) opened its own
 * EventSource, so a single admin tab held 2+ open streams. Each stream keeps
 * a server connection alive for the whole session, and with sync gunicorn
 * workers that starved the API (every other request queued for seconds).
 * A single stream per browser tab, shared via context, fixes that.
 *
 * The stream is bound to the ACCESS TOKEN IDENTITY, not just "a token exists":
 * if the user logs out or another account logs in on the same tab, the old
 * EventSource is closed and re-opened with the current token. Otherwise a
 * stream started for user A would keep delivering user A's orders after user B
 * logs in on the same browser.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const esRef = useRef<EventSource | null>(null);
  const boundEventsRef = useRef<Set<string>>(new Set());
  const handlersRef = useRef<Map<string, Set<EventHandler>>>(new Map());
  // The token the currently-open EventSource was opened with ('' = none).
  const esTokenRef = useRef<string | null>(null);
  const [connected, setConnected] = useState(false);

  const dispatch = useCallback((event: string, raw: string) => {
    // Invalidate the lightweight GET cache BEFORE handlers run. Handlers kick
    // off their refetches synchronously (e.g. a support ticket thread reloading
    // on a reply event), and apiFetch() reads the 5s GET cache synchronously at
    // call time — so clearing after the loop would still serve those refetches
    // a stale pre-event cached response.
    if (CACHE_BUSTING_EVENTS.has(event)) {
      clearApiCache();
    }
    const handlers = handlersRef.current.get(event);
    if (!handlers || handlers.size === 0) return;
    let data: unknown = raw;
    try {
      data = JSON.parse(raw);
    } catch {
      // keep the raw string
    }
    handlers.forEach((h) => {
      try {
        h(data);
      } catch (e) {
        console.error(`[Realtime] handler error for "${event}":`, e);
      }
    });
  }, []);

  const ensureBound = useCallback(
    (es: EventSource, event: string) => {
      if (boundEventsRef.current.has(event)) return;
      boundEventsRef.current.add(event);
      es.addEventListener(event, (ev: MessageEvent) => dispatch(event, ev.data));
    },
    [dispatch]
  );

  const subscribe = useCallback(
    <T = unknown>(event: string, handler: (data: T) => void): (() => void) => {
      let set = handlersRef.current.get(event);
      if (!set) {
        set = new Set();
        handlersRef.current.set(event, set);
      }
      set.add(handler as unknown as EventHandler);

      if (esRef.current) ensureBound(esRef.current, event);

      return () => {
        const s = handlersRef.current.get(event);
        if (s) {
          s.delete(handler as unknown as EventHandler);
          if (s.size === 0) handlersRef.current.delete(event);
        }
      };
    },
    [ensureBound]
  );

  useEffect(() => {
    // Skip SSE connection entirely for unauthenticated users (public pages).
    // The track-order page has its own EventSource and doesn't use this provider.
    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectDelay = 3000;
    // Monotonic attempt counter: if two connect() calls overlap (auth event +
    // error retry), only the newest one is allowed to create the EventSource —
    // otherwise a stale connect leaks a second open stream.
    let attempt = 0;
    // After an error we force a token refresh before reconnecting; otherwise an
    // expired-but-present access token 401s forever in a 3s reconnect loop.
    let forceRefresh = false;

    const refreshAccessToken = async (): Promise<string | null> => {
      try {
        const refresh = localStorage.getItem('refresh_token');
        if (!refresh) return null;
        const res = await fetch(`${BASE_URL}/api/v1/token/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        const payload = data.data ?? data;
        if (payload.access) {
          localStorage.setItem('access_token', payload.access);
          if (payload.refresh) {
            localStorage.setItem('refresh_token', payload.refresh);
          }
          return payload.access as string;
        }
        return null;
      } catch {
        return null;
      }
    };

    const closeEs = () => {
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
      setConnected(false);
    };

    const connect = async () => {
      const myAttempt = ++attempt;
      if (disposed) return;
      closeEs();
      // A fresh EventSource must bind every listener again
      boundEventsRef.current.clear();

      let token = localStorage.getItem('access_token');
      if (forceRefresh || !token) token = (await refreshAccessToken()) ?? token;
      if (disposed) return;

      // No token at all (logged out) — nothing to stream; remember the identity
      // change so a later login triggers a reconnect.
      if (!token) {
        esTokenRef.current = null;
        return;
      }
      // A newer connect() started while we were refreshing the token — abandon
      // so only one EventSource is ever created.
      if (myAttempt !== attempt) return;

      // Try Go SSE server first, fallback to Django SSE
      const goSSEBase = resolveGoSSEBase(BASE_URL || '');
      const goSSEUrl = `${goSSEBase}/sse?token=${encodeURIComponent(token)}`;
      const djangoSSEUrl = `${BASE_URL}/api/v1/notifications/notifications/stream/?token=${encodeURIComponent(token)}`;

      let useGoSSE = true; // Start with Go SSE
      let failCount = 0;

      const createEventSource = (url: string) => {
        const es = new EventSource(url);
        esRef.current = es;
        esTokenRef.current = token;

        es.onopen = () => {
          if (!disposed) {
            setConnected(true);
            failCount = 0;
            reconnectDelay = 3000; // healthy connection → reset backoff
          }
        };

        // EventSource auto-reconnects on its own.
        // Only intercept to switch from Go → Django after repeated failures.
        es.onerror = () => {
          if (disposed) return;
          setConnected(false);
          failCount++;
          if (failCount >= 3 && useGoSSE) {
            // Go SSE failed 3+ times — switch to Django SSE
            closeEs();
            useGoSSE = false;
            createEventSource(djangoSSEUrl);
            return;
          }
          // Otherwise let EventSource auto-reconnect naturally.
          // Only force reconnect with token refresh after prolonged failure.
          if (failCount > 5) {
            if (retryTimer) clearTimeout(retryTimer);
            forceRefresh = true;
            retryTimer = setTimeout(connect, Math.min(reconnectDelay, 30000));
            reconnectDelay = Math.min(reconnectDelay * 2, 30000);
          }
        };

        // Bind every event name that is (or will be) subscribed
        handlersRef.current.forEach((_, name) => ensureBound(es, name));
      };

      createEventSource(goSSEUrl);
    };

    // Reconnect whenever the token identity changes (login, logout, another
    // account, token refresh in another tab). Same-tab changes are announced
    // via the 'auth-tokens-changed' custom event; cross-tab via 'storage'.
    const maybeReconnect = () => {
      if (disposed) return;
      const token = localStorage.getItem('access_token');
      if (token === esTokenRef.current) return; // same identity — keep stream
      connect();
    };

    connect();

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'access_token' || e.key === 'refresh_token' || e.key === null) {
        maybeReconnect();
      }
    };
    const onAuthChange = () => maybeReconnect();
    window.addEventListener('storage', onStorage);
    window.addEventListener('auth-tokens-changed', onAuthChange);

    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('auth-tokens-changed', onAuthChange);
      closeEs();
    };
  }, [ensureBound]);

  const value = useMemo(() => ({ subscribe, connected }), [subscribe, connected]);

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtimeStream(): RealtimeContextValue | null {
  return useContext(RealtimeContext);
}
