'use client';

import type { SoundChoice } from './userPreferences';

/**
 * Notification tones, synthesised with the Web Audio API.
 *
 * Deliberately asset-free: no `.mp3` to ship or cache, no licence questions, and
 * it works offline on the kitchen tablet / billing terminal. The chosen
 * preference (`chime | waiter_call | bell`) maps to a distinct short motif.
 *
 * Browsers block audio until the user interacts with the page, so call
 * `unlockAudio()` from a real gesture (button click / first keydown) before
 * expecting sound.
 */

let audioCtx: AudioContext | null = null;
let unlocked = false;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

/** Resume the audio context from a user gesture. Returns true when ready. */
export async function unlockAudio(): Promise<boolean> {
  const ctx = getContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') await ctx.resume();
    unlocked = ctx.state === 'running';
    return unlocked;
  } catch {
    return false;
  }
}

export function isAudioUnlocked(): boolean {
  if (unlocked && audioCtx?.state === 'running') return true;
  return audioCtx?.state === 'running';
}

function blip(
  ctx: AudioContext,
  {
    freq,
    startAt,
    duration,
    type = 'sine',
    peak = 0.16,
  }: { freq: number; startAt: number; duration: number; type?: OscillatorType; peak?: number },
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  // Short attack, exponential decay — a clean "ping" rather than a click.
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

/** Play the chosen tone. No-op when the choice is `none` or audio is locked. */
export function playNotificationSound(choice: SoundChoice): void {
  if (choice === 'none') return;
  const ctx = getContext();
  if (!ctx || ctx.state !== 'running') return;

  const t = ctx.currentTime;
  switch (choice) {
    case 'waiter_call':
      // Urgent rising three-note motif.
      blip(ctx, { freq: 660, startAt: t, duration: 0.16, type: 'triangle' });
      blip(ctx, { freq: 880, startAt: t + 0.18, duration: 0.16, type: 'triangle' });
      blip(ctx, { freq: 1180, startAt: t + 0.36, duration: 0.28, type: 'triangle' });
      break;
    case 'bell':
      // Two-harmonic decaying ding.
      blip(ctx, { freq: 1046, startAt: t, duration: 0.9, peak: 0.14 });
      blip(ctx, { freq: 2093, startAt: t, duration: 0.5, peak: 0.05 });
      break;
    case 'chime':
    default:
      // Soft two-note chime.
      blip(ctx, { freq: 880, startAt: t, duration: 0.18 });
      blip(ctx, { freq: 1174, startAt: t + 0.16, duration: 0.26 });
      break;
  }
}
