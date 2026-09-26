'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Loader2, RefreshCw, Upload, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import LivenessMotionGuide from '@/components/attendance/LivenessMotionGuide';

/** A single captured (or uploaded) frame. */
export interface CapturedFrame {
  blob: Blob;
  /** Small JPEG data URL for on-screen confirmation. */
  preview: string;
  capturedAt: number;
  /** Which prompt this frame answered. */
  label: string;
  /** `upload` only happens when the device has no usable camera. */
  source: 'camera' | 'upload';
}

interface CameraCaptureProps {
  open: boolean;
  onClose: () => void;
  onCapture: (frames: CapturedFrame[]) => void;
  title?: string;
  hint?: string;
  /** One prompt per frame. A single prompt means a single photo. */
  prompts?: string[];
  /** Auto-capture this many frames at `intervalMs` after one get-ready fill. */
  burst?: { count: number; intervalMs: number };
  /**
   * Start capturing by itself once the camera is live, instead of waiting for a
   * tap. Meant for a check-in, where the action that opened the sheet has
   * already stated the intent. Left off only for flows that need a mid-sequence
   * decision between frames.
   */
  autoCapture?: boolean;
  /** Allow the file picker when there is no usable camera. */
  allowUploadFallback?: boolean;
  /**
   * Liveness challenge name (`nod`, `tilt`, `move_closer`, `move_away`). When
   * set, the sheet shows an animated demonstration of the motion instead of a
   * text prompt.
   */
  motion?: string | null;
  /**
   * Per-prompt motion names, one entry per `prompts` item. Face enrolment uses
   * these to animate each pose (`front`, `turn_left`, `turn_right`) while it
   * fills that pose's ring. Ignored when `motion` is set.
   */
  motions?: (string | null)[];
}

const MAX_EDGE = 720;
const JPEG_QUALITY = 0.85;
/** Preview thumbnails only — small enough to hold a few frames in state. */
const PREVIEW_QUALITY = 0.6;

const DEFAULT_PROMPTS = ['Look at the camera'];

/**
 * How long each guided pose takes to fill before its frame is captured. There
 * is no countdown number to time a spoofing attempt against, and a slow, even
 * fill is calmer to follow than "3, 2, 1" — five seconds gives someone time to
 * settle into the pose without making the setup drag.
 */
const POSE_HOLD_MS = 2000;
/** The liveness burst gets a single, slightly shorter get-ready fill. */
const BURST_ARM_MS = 3500;

/**
 * The face-placement guide oval. The progress stroke traces this *identical*
 * geometry, so the outline and the progress can never drift into different
 * shapes.
 */
const GUIDE_CX = 50;
const GUIDE_CY = 60;
const GUIDE_RX = 49;
const GUIDE_RY = 59;

/**
 * The guide ellipse as a path that starts at 12 o'clock and sweeps clockwise.
 *
 * Both strokes use this exact `d`, so the dashed outline and the progress fill
 * are literally the same shape. A `<ellipse>` with `transform="rotate(-90 …)"`
 * (the obvious way to start at the top) rotates the geometry too, swapping
 * rx/ry — which is what made the progress look like a wider oval than the round
 * guide it was supposed to trace.
 */
const GUIDE_PATH = [
  `M ${GUIDE_CX} ${GUIDE_CY - GUIDE_RY}`,
  `A ${GUIDE_RX} ${GUIDE_RY} 0 0 1 ${GUIDE_CX} ${GUIDE_CY + GUIDE_RY}`,
  `A ${GUIDE_RX} ${GUIDE_RY} 0 0 1 ${GUIDE_CX} ${GUIDE_CY - GUIDE_RY}`,
].join(' ');

/**
 * Perimeter of the guide ellipse (Ramanujan's approximation). Feeding the real
 * perimeter into `strokeDasharray` keeps the fill exact in every browser — the
 * `pathLength={1}` shortcut is ignored for `ellipse` by some engines, which made
 * the progress read as a dotted circle instead of the oval outline.
 */
const GUIDE_PERIMETER = (() => {
  const a = GUIDE_RX;
  const b = GUIDE_RY;
  const h = ((a - b) * (a - b)) / ((a + b) * (a + b));
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
})();

/**
 * Face-placement oval that doubles as the capture-progress ring.
 *
 * A dashed track and a solid green fill share one path, so the shape the person
 * aims with is exactly the shape the progress travels along.
 */
function FramingGuide({ progress, durationMs = 0 }: { progress: number; durationMs?: number }) {
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <svg viewBox="0 0 100 120" className="h-3/5 w-2/3" fill="none" aria-hidden="true">
      <path
        d={GUIDE_PATH}
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1.5"
        strokeDasharray="6 6"
      />
      <path
        d={GUIDE_PATH}
        stroke="#34d399"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={GUIDE_PERIMETER}
        strokeDashoffset={GUIDE_PERIMETER * (1 - clamped)}
        style={{ transition: durationMs > 0 ? `stroke-dashoffset ${durationMs}ms linear` : 'none' }}
      />
    </svg>
  );
}

/**
 * In-app camera.
 *
 * The attendance screen used to call `<input type="file" capture="user">`, which
 * opens the OS file picker on desktop and lets anyone submit a stored photo. This
 * captures a live frame instead, so the image is fresh and cannot come from the
 * photo library.
 *
 * The preview is mirrored (normal selfie framing) but the stored frame is not —
 * biometric matching wants the natural orientation, and it keeps the audit image
 * consistent.
 */
export default function CameraCapture({
  open,
  onClose,
  onCapture,
  title = 'Take a photo',
  hint,
  prompts = DEFAULT_PROMPTS,
  burst,
  autoCapture = false,
  allowUploadFallback = true,
  motion = null,
  motions,
}: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const framesRef = useRef<CapturedFrame[]>([]);
  const cancelledRef = useRef(false);
  /** Auto-capture runs at most once per open; a manual retry stays available. */
  const autoStartedRef = useRef(false);
  /** Guards against a tap on Capture racing the automatic first run. */
  const collectingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [unsupported, setUnsupported] = useState(false);
  const [promptIndex, setPromptIndex] = useState(0);
  /** Ring fill (0..1) plus how long it takes to get there — the capture timer. */
  const [ring, setRing] = useState<{ value: number; durationMs: number }>({ value: 0, durationMs: 0 });

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  // Start the camera when the sheet opens, and always release it on close —
  // a leaked track keeps the camera light on and blocks the next attempt.
  useEffect(() => {
    if (!open) return;
    cancelledRef.current = false;
    setError(null);
    setUnsupported(false);
    setReady(false);
    setPromptIndex(0);
    setRing({ value: 0, durationMs: 0 });
    framesRef.current = [];
    autoStartedRef.current = false;
    collectingRef.current = false;

    const start = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setUnsupported(true);
        return;
      }
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        setError({
          code: 'insecure_context',
          message: 'The camera needs a secure connection. Open this site over https:// (or on localhost).',
        });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
          audio: false,
        });
        if (cancelledRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {
            /* autoplay can be blocked; the first frame still renders */
          });
        }
        setReady(true);
      } catch (err: any) {
        const name = err?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          setError({
            code: 'camera_blocked',
            message: 'Camera access is blocked. Open the site settings (lock icon in the address bar), allow Camera, then try again.',
          });
        } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
          setError({
            code: 'camera_missing',
            message: 'No camera was found on this device. Use a saved photo instead, or clock in from a phone.',
          });
        } else if (name === 'NotReadableError') {
          setError({
            code: 'camera_busy',
            message: 'The camera is in use by another app. Close it and try again.',
          });
        } else {
          setError({ code: 'camera_error', message: err?.message || 'Could not start the camera.' });
        }
      }
    };

    start();

    return () => {
      cancelledRef.current = true;
      stopStream();
    };
  }, [open, stopStream]);

  /** Grabs the current video frame as a downscaled JPEG. */
  const grabFrame = useCallback(async (label: string): Promise<CapturedFrame | null> => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return null;

    const scale = Math.min(1, MAX_EDGE / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    );
    if (!blob) return null;

    return {
      blob,
      preview: canvas.toDataURL('image/jpeg', PREVIEW_QUALITY),
      capturedAt: Date.now(),
      label,
      source: 'camera',
    };
  }, []);

  /** Grab one frame for `label` and append it; returns false when it failed. */
  const captureStep = useCallback(async (label: string) => {
    const frame = await grabFrame(label);
    if (!frame) {
      setError({ code: 'capture_failed', message: 'Could not capture the frame. Hold still and try again.' });
      return false;
    }
    framesRef.current = [...framesRef.current, frame];
    return true;
  }, [grabFrame]);

  /**
   * The whole capture runs on its own — no shutter button and no countdown.
   *
   * The face outline is the timer: it fills once per pose over `POSE_HOLD_MS`,
   * then that pose's frame is shot and the ring restarts for the next pose. The
   * liveness burst instead uses a single get-ready fill and then shoots the
   * frames across the motion.
   */
  const runAuto = useCallback(async () => {
    if (collectingRef.current) return;
    collectingRef.current = true;
    setError(null);
    const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
    /** Drain the ring to empty instantly, then fill it over `holdMs`. */
    const holdRing = async (holdMs: number) => {
      setRing({ value: 0, durationMs: 0 });
      await wait(60);
      if (cancelledRef.current) return;
      setRing({ value: 1, durationMs: holdMs });
      await wait(holdMs);
    };
    try {
      if (burst) {
        // Liveness: several frames spanning the challenge, so the server can
        // verify motion itself instead of trusting a client boolean.
        setRing({ value: 1, durationMs: BURST_ARM_MS });
        await wait(BURST_ARM_MS);
        if (cancelledRef.current) return;
        for (let index = 0; index < burst.count; index += 1) {
          const frame = await grabFrame(`frame-${index + 1}`);
          if (frame) framesRef.current = [...framesRef.current, frame];
          if (index < burst.count - 1) {
            await wait(burst.intervalMs);
            if (cancelledRef.current) return;
          }
        }
        onCapture(framesRef.current);
        return;
      }

      const total = Math.max(1, prompts.length);
      for (let index = 0; index < total; index += 1) {
        setPromptIndex(index);
        await holdRing(POSE_HOLD_MS);
        if (cancelledRef.current) return;
        if (!(await captureStep(prompts[index] ?? 'photo'))) return;
        if (index < total - 1) {
          await wait(400);
          if (cancelledRef.current) return;
        }
      }
      onCapture(framesRef.current);
    } finally {
      collectingRef.current = false;
    }
  }, [burst, captureStep, grabFrame, onCapture, prompts]);

  // Fires once per open, as soon as the camera is live. There is deliberately no
  // manual fallback button: on a failed grab the sheet offers close-and-retry.
  useEffect(() => {
    if (!open || !autoCapture || !ready || error || autoStartedRef.current) return;
    autoStartedRef.current = true;
    runAuto();
  }, [open, autoCapture, ready, error, runAuto]);

  // File fallback — only offered when the camera genuinely cannot be used, so
  // the primary path can never be satisfied by an old photo.
  const onFilePicked = async (file: File | null) => {
    if (!file) return;
    const preview = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
    onCapture([{
      blob: file,
      preview,
      capturedAt: Date.now(),
      label: 'uploaded',
      source: 'upload',
    }]);
  };

  if (!open) return null;

  const totalFrames = burst?.count ?? prompts.length;
  const showUploadFallback = allowUploadFallback && (unsupported || Boolean(error));
  const currentPrompt = burst ? hint : (prompts[promptIndex] ?? '');
  // A single `motion` covers the whole sheet (liveness); `motions` animates each
  // pose of the enrolment sequence in turn.
  const activeMotion = motion ?? motions?.[promptIndex] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:max-w-lg sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold text-primary">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            className="rounded-lg p-1 text-primary/50 hover:bg-primary/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* The instruction is a demonstration rather than a written prompt: the
            animation shows the motion, and the caption underneath keeps the
            wording (and the screen-reader label) available. */}
        {!error && activeMotion && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2">
            <LivenessMotionGuide challenge={activeMotion} label={currentPrompt} />
            {currentPrompt && (
              <p className="mt-1 text-center text-xs font-semibold text-emerald-700">
                {totalFrames > 1 ? `${Math.min(promptIndex + 1, totalFrames)} of ${totalFrames} · ` : ''}
                {currentPrompt}
              </p>
            )}
          </div>
        )}

        {!error && !activeMotion && currentPrompt && (
          <p className="mt-2 text-xs font-semibold text-primary/70">
            {totalFrames > 1 ? `${Math.min(promptIndex + 1, totalFrames)} of ${totalFrames} · ` : ''}
            {currentPrompt}
          </p>
        )}

        {/* Live preview */}
        <div className="relative mx-auto mt-3 aspect-[3/4] max-h-[50dvh] w-full overflow-hidden rounded-2xl bg-black sm:max-h-[56dvh]">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full scale-x-[-1] object-cover"
          />

          {/* Framing guide + capture progress ring */}
          {ready && !error && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <FramingGuide progress={ring.value} durationMs={ring.durationMs} />
            </div>
          )}

          {!ready && !error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80">
              <Loader2 className="h-6 w-6 animate-spin" />
              <p className="text-xs">Starting camera…</p>
            </div>
          )}
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error.message}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {showUploadFallback && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => onFilePicked(event.target.files?.[0] ?? null)}
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="h-11 w-full rounded-xl text-sm font-bold"
              >
                <Upload className="mr-2 h-4 w-4" />
                Use a saved photo instead
              </Button>
              <p className="text-[11px] leading-relaxed text-amber-600">
                Saved photos are marked as unverified — your manager can see the difference.
              </p>
            </>
          )}

          {error && (
            <Button variant="outline" onClick={onClose} className="h-11 w-full rounded-xl text-sm font-bold">
              <RefreshCw className="mr-2 h-4 w-4" /> Close and retry
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
