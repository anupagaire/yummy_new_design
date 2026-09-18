'use client';

import { createContext, useContext, type ReactNode } from 'react';

import { useAuth } from '@/context/AuthContext';
import { useNotificationSound } from '@/hooks/useNotificationSound';

type NotificationSoundValue = ReturnType<typeof useNotificationSound> & {
  /** The role the sound filter is using (lower-case). */
  role: string;
};

const NotificationSoundContext = createContext<NotificationSoundValue | null>(null);

/**
 * Owns the **single** notification-sound subscription for the whole app.
 *
 * Mounted once (root layout) so the workspace screens, the `/notifications`
 * page and anything else share one listener — two hook instances would both
 * ring for the same event. The role comes from `AuthContext`, so the sound
 * filter follows the signed-in user and re-subscribes when they change.
 */
export function NotificationSoundProvider({ children }: { children: ReactNode }) {
  const { currentUser } = useAuth();
  const role = (currentUser?.role ?? '').toLowerCase();
  const value = useNotificationSound(role);

  return (
    <NotificationSoundContext.Provider value={{ ...value, role }}>
      {children}
    </NotificationSoundContext.Provider>
  );
}

/** Returns null outside the provider (sound simply does not play). */
export function useNotificationSoundContext(): NotificationSoundValue | null {
  return useContext(NotificationSoundContext);
}
