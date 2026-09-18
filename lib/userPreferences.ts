'use client';

import { apiFetch } from './api';

export type SoundChoice = 'chime' | 'waiter_call' | 'bell' | 'none';

export const SOUND_CHOICES: { value: SoundChoice; label: string }[] = [
  { value: 'chime', label: 'Chime' },
  { value: 'waiter_call', label: 'Waiter call' },
  { value: 'bell', label: 'Bell' },
  { value: 'none', label: 'None' },
];

export interface UserPreferences {
  notification_sound_enabled: boolean;
  notification_sound: SoundChoice;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  notification_sound_enabled: true,
  notification_sound: 'chime',
};

const STORAGE_KEY = 'user_notification_prefs';
const ENDPOINT = '/api/v1/user/preferences/';

function normalize(raw: unknown): UserPreferences {
  const value = (raw ?? {}) as Partial<UserPreferences>;
  return {
    notification_sound_enabled: value.notification_sound_enabled ?? true,
    notification_sound: (value.notification_sound ?? 'chime') as SoundChoice,
  };
}

/** Cached copy so the setting applies instantly on the next page load. */
export function readCachedPreferences(): UserPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return normalize(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function cachePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* storage disabled — preferences still apply for this session */
  }
}

export async function fetchPreferences(): Promise<UserPreferences> {
  const res = await apiFetch(ENDPOINT);
  if (!res.ok) throw new Error(`Failed to load preferences (${res.status})`);
  const payload = await res.json();
  const prefs = normalize(payload?.data ?? payload);
  cachePreferences(prefs);
  return prefs;
}

export async function savePreferences(
  patch: Partial<UserPreferences>,
): Promise<UserPreferences> {
  const res = await apiFetch(ENDPOINT, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error(`Failed to save preferences (${res.status})`);
  const payload = await res.json();
  const prefs = normalize({ ...readCachedPreferences(), ...(payload?.data ?? payload) });
  cachePreferences(prefs);
  return prefs;
}
