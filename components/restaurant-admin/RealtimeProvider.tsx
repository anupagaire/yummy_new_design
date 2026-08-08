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
        if (data.access) {
          localStorage.setItem('access_token', data.access);
          return data.access as string;
        }
        return null;
      } catch {
        return null;
      }
    };

    const connect = async () => {
      if (disposed) return;
      if (esRef.current) esRef.current.close();
      // A fresh EventSource must bind every listener again
      boundEventsRef.current.clear();

      let token = localStorage.getItem('access_token');
      if (forceRefresh || !token) token = (await refreshAccessToken()) ?? token;
      if (!token || disposed) return;

      const es = new EventSource(
        `${BASE_URL}/api/v1/notifications/notifications/stream/?token=${encodeURIComponent(token)}`
      );
      esRef.current = es;

      es.onopen = () => {
        if (!disposed) setConnected(true);
      };

      es.onerror = () => {
        es.close();
        if (esRef.current === es) esRef.current = null;
        if (disposed) return;
        setConnected(false);
        if (retryTimer) clearTimeout(retryTimer);
        forceRefresh = true;
        retryTimer = setTimeout(connect, 3000);
      };

      // Bind every event name that is (or will be) subscribed
      handlersRef.current.forEach((_, name) => ensureBound(es, name));
    };

    connect();

    return () => {
      disposed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (esRef.current) esRef.current.close();
      esRef.current = null;
    };
  }, [ensureBound]);

  const value = useMemo(() => ({ subscribe, connected }), [subscribe, connected]);

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtimeStream(): RealtimeContextValue | null {
  return useContext(RealtimeContext);
}
