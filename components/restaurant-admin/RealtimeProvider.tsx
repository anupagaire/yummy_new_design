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

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

type EventHandler = (data: unknown) => void;

interface RealtimeContextValue {
  /** Subscribe to a named SSE event. Returns an unsubscribe function. */
  subscribe: <T = unknown>(event: string, handler: (data: T) => void) => () => void;
  /** Whether the underlying EventSource is currently open. */
  connected: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

/**
 * One shared Server-Sent Events connection for the whole admin panel.
 *
 * Previously every component (notification bell, orders page) opened its own
 * EventSource, so a single admin tab held 2+ open streams. Each stream keeps
 * a server connection alive for the whole session, and with sync gunicorn
 * workers that starved the API (every other request queued for seconds).
 * A single stream per browser tab, shared via context, fixes that.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const esRef = useRef<EventSource | null>(null);
  const boundEventsRef = useRef<Set<string>>(new Set());
  const handlersRef = useRef<Map<string, Set<EventHandler>>>(new Map());
  const [connected, setConnected] = useState(false);

  const dispatch = useCallback((event: string, raw: string) => {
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
    let disposed = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectDelay = 3000;
    // Monotonic attempt counter: if two connect() calls overlap (visibility
    // event + error retry), only the newest one is allowed to create the
    // EventSource — otherwise a stale connect leaks a second open stream.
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
    };

    const connect = async () => {
      const myAttempt = ++attempt;
      if (disposed) return;
      closeEs();
      // A fresh EventSource must bind every listener again
      boundEventsRef.current.clear();

      let token = localStorage.getItem('access_token');
      if (forceRefresh || !token) token = (await refreshAccessToken()) ?? token;
      if (!token || disposed) return;
      // A newer connect() started while we were refreshing the token — abandon
      // so only one EventSource is ever created.
      if (myAttempt !== attempt) return;

      // Try Go SSE server first, fallback to Django SSE
      const goSSEUrl = `http://127.0.0.1:8080/sse?token=${encodeURIComponent(token)}`;
      // const goSSEUrl = `${BASE_URL}/sse?token=${encodeURIComponent(token)}`;
      const djangoSSEUrl = `${BASE_URL}/api/v1/notifications/notifications/stream/?token=${encodeURIComponent(token)}`;

      let useGoSSE = true; // Start with Go SSE

      const createEventSource = (url: string) => {
        const es = new EventSource(url);
        esRef.current = es;

        es.onopen = () => {
          if (!disposed) {
            setConnected(true);
            reconnectDelay = 3000; // healthy connection → reset backoff
          }
        };

        es.onerror = () => {
          closeEs();
          if (disposed) return;
          setConnected(false);

          // If Go SSE failed, fallback to Django SSE
          if (useGoSSE) {
            console.warn('[Realtime] Go SSE failed, falling back to Django SSE');
            useGoSSE = false;
            createEventSource(djangoSSEUrl);
            return;
          }

          if (retryTimer) clearTimeout(retryTimer);
          forceRefresh = true;
          // Exponential backoff (3s → 6s → 12s → … 30s max) so a flapping
          // stream doesn't hammer the server with reconnect attempts.
          retryTimer = setTimeout(connect, reconnectDelay);
          reconnectDelay = Math.min(reconnectDelay * 2, 30000);
        };

        // Bind every event name that is (or will be) subscribed
        handlersRef.current.forEach((_, name) => ensureBound(es, name));
      };

      createEventSource(goSSEUrl);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        // Reconnect when the tab regains focus (stream may have been closed).
        // Force a token refresh so an expired access token doesn't burn an
        // extra 401→refresh cycle before the stream works again.
        if (!esRef.current) {
          if (retryTimer) clearTimeout(retryTimer);
          retryTimer = null;
          forceRefresh = true;
          connect();
        }
      } else if (document.visibilityState === 'hidden') {
        // A hidden tab's stream still occupies a server thread — release it
        // instead of letting it pin a gunicorn thread indefinitely.
        if (retryTimer) clearTimeout(retryTimer);
        retryTimer = null;
        closeEs();
        setConnected(false);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    connect();

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (retryTimer) clearTimeout(retryTimer);
      closeEs();
    };
  }, [ensureBound]);

  const value = useMemo(() => ({ subscribe, connected }), [subscribe, connected]);

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtimeStream(): RealtimeContextValue | null {
  return useContext(RealtimeContext);
}
