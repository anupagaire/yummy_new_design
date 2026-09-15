'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { WORKSPACE_PRIORITY_TYPES } from '@/lib/notificationRoutes';
import { isAudioUnlocked, playNotificationSound, unlockAudio } from '@/lib/notificationSound';
import {
  cachePreferences,
  fetchPreferences,
  readCachedPreferences,
  savePreferences,
  type SoundChoice,
  type UserPreferences,
} from '@/lib/userPreferences';

// At least this long between two rings, so a burst of events (or the duplicate
// `waiter_called` + `notification` pair) cannot machine-gun the speaker.
const RATE_LIMIT_MS = 1500;

/** Minimal shapes of the SSE payloads this hook cares about. */
interface RealtimeNotification {
  id?: number;
  notification_type?: string;
  type?: string;
  created_on?: string;
}

interface WaiterCalledPayload {
  order?: { id?: number };
  order_id?: number;
  table_number?: string;
  room_number?: string;
}

/**
 * Plays the operator's chosen notification tone for the priority events of
 * their role. Safe to call on every workspace screen (it is a no-op until the
 * user has enabled audio and their preference is on).
 */
export function useNotificationSound(role?: string | null) {
  const [prefs, setPrefs] = useState<UserPreferences>(() => readCachedPreferences());
  const [unlocked, setUnlocked] = useState<boolean>(() => isAudioUnlocked());
  const realtime = useRealtimeStream();
  const lastPlayRef = useRef(0);
  const seenRef = useRef<Set<string>>(new Set());

  // Authoritative preferences (falls back to the cached/default copy).
  useEffect(() => {
    let cancelled = false;
    fetchPreferences()
      .then((next) => {
        if (!cancelled) setPrefs(next);
      })
      .catch(() => {
        /* offline / not signed in — keep the cached copy */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Unlock the audio context on the first real interaction so the first
  // notification after that can actually ring.
  useEffect(() => {
    const attempt = () => {
      unlockAudio()
        .then((ok) => setUnlocked(ok))
        .catch(() => {});
    };
    window.addEventListener('pointerdown', attempt, { once: true });
    window.addEventListener('keydown', attempt, { once: true });
    return () => {
      window.removeEventListener('pointerdown', attempt);
      window.removeEventListener('keydown', attempt);
    };
  }, []);

  const play = useCallback(
    (key: string, override?: SoundChoice) => {
      if (!prefs.notification_sound_enabled) return;
      const choice = override ?? prefs.notification_sound;
      if (choice === 'none') return;
      if (seenRef.current.has(key)) return;
      const now = Date.now();
      if (now - lastPlayRef.current < RATE_LIMIT_MS) {
        return;
      }
      seenRef.current.add(key);
      lastPlayRef.current = now;
      playNotificationSound(choice);
    },
    [prefs.notification_sound_enabled, prefs.notification_sound],
  );

  useEffect(() => {
    if (!realtime) return;
    const r = (role ?? '').toLowerCase();
    const priority = WORKSPACE_PRIORITY_TYPES[r] ?? [];

    const unNotif = realtime.subscribe<RealtimeNotification>('notification', (n) => {
      const type = n?.notification_type || n?.type;
      if (!type || !priority.includes(type)) return;
      const key = n?.id != null ? `n:${n.id}` : `n:${type}:${n?.created_on ?? ''}`;
      play(key);
    });

    const unCall = realtime.subscribe<WaiterCalledPayload>('waiter_called', (data) => {
      // An explicit waiter call is always worth a ring (the user's tone choice
      // still decides what it sounds like).
      const id =
        data?.order?.id ?? data?.order_id ?? data?.table_number ?? data?.room_number;
      play(`c:${id ?? Date.now()}`);
    });

    return () => {
      unNotif();
      unCall();
    };
  }, [realtime, role, play]);

  const persist = useCallback(async (patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      cachePreferences(next);
      return next;
    });
    try {
      const saved = await savePreferences(patch);
      setPrefs(saved);
    } catch {
      /* optimistic value stays; it will resync on the next load */
    }
  }, []);

  const enableAudio = useCallback(async () => {
    const ok = await unlockAudio();
    setUnlocked(ok);
    if (ok) {
      playNotificationSound(prefs.notification_sound === 'none' ? 'chime' : prefs.notification_sound);
    }
    return ok;
  }, [prefs.notification_sound]);

  const test = useCallback(async () => {
    await unlockAudio();
    setUnlocked(isAudioUnlocked());
    playNotificationSound(prefs.notification_sound === 'none' ? 'chime' : prefs.notification_sound);
  }, [prefs.notification_sound]);

  /** Preview a specific tone (used when the operator picks a new one). */
  const preview = useCallback(async (choice: SoundChoice) => {
    await unlockAudio();
    setUnlocked(isAudioUnlocked());
    playNotificationSound(choice === 'none' ? 'chime' : choice);
  }, []);

  const setEnabled = useCallback(
    (enabled: boolean) => persist({ notification_sound_enabled: enabled }),
    [persist],
  );

  const setSound = useCallback(
    (sound: SoundChoice) => persist({ notification_sound: sound }),
    [persist],
  );

  return { prefs, unlocked, enableAudio, setEnabled, setSound, test, preview };
}
