'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, Loader2, RefreshCw, Upload, X } from 'lucide-react';

import { Button } from '@/components/ui/button';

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
  /** Auto-capture this many frames at `intervalMs` after one countdown. */
  burst?: { count: number; intervalMs: number };
  /**
   * Start the countdown by itself once the camera is live, instead of waiting
   * for a tap on Capture. Meant for a check-in, where the button that opened the
   * sheet has already stated the intent. Left off for multi-prompt flows (face
   * enrolment), where the person has to change pose between frames.
   */
  autoCapture?: boolean;
  /** Allow the file picker when there is no usable camera. */
  allowUploadFallback?: boolean;
}

const MAX_EDGE = 720;
const JPEG_QUALITY = 0.85;
/** Preview thumbnails only — small enough to hold a few frames in state. */
const PREVIEW_QUALITY = 0.6;

const DEFAULT_PROMPTS = ['Look at the camera'];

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
  const [countdown, setCountdown] = useState<number | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);
  const [promptIndex, setPromptIndex] = useState(0);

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
    setPreviews([]);
    setPromptIndex(0);
    // A close during capture skips these resets (the cleanup only runs while the
    // sheet is still open), which would leave Capture disabled on the next open.
    setCapturing(false);
    setCountdown(null);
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

  const runCountdown = useCallback(async (seconds: number) => {
    for (let remaining = seconds; remaining > 0; remaining -= 1) {
      setCountdown(remaining);
      await new Promise((resolve) => window.setTimeout(resolve, 1000));
      if (cancelledRef.current) return false;
    }
    setCountdown(null);
    return true;
  }, []);

  const collect = useCallback(async () => {
    if (collectingRef.current) return;
    collectingRef.current = true;
    setCapturing(true);
    setError(null);
    try {
      if (!(await runCountdown(3))) return;
      if (cancelledRef.current) return;

      if (burst) {
        // Liveness: several frames spanning the challenge, so the server can
        // verify motion itself instead of trusting a client boolean.
        for (let index = 0; index < burst.count; index += 1) {
          const frame = await grabFrame(`frame-${index + 1}`);
          if (frame) {
            framesRef.current = [...framesRef.current, frame];
            setPreviews(framesRef.current.map((f) => f.preview));
          }
          if (index < burst.count - 1) {
            await new Promise((resolve) => window.setTimeout(resolve, burst.intervalMs));
            if (cancelledRef.current) return;
          }
        }
      } else {
        const frame = await grabFrame(prompts[promptIndex] ?? 'photo');
        if (!frame) {
          setError({ code: 'capture_failed', message: 'Could not capture the frame. Hold still and try again.' });
          return;
        }
        framesRef.current = [...framesRef.current, frame];
        setPreviews(framesRef.current.map((f) => f.preview));
      }

      if (framesRef.current.length >= (burst?.count ?? prompts.length)) {
        onCapture(framesRef.current);
      } else {
        setPromptIndex((index) => index + 1);
      }
    } finally {
      collectingRef.current = false;
      if (!cancelledRef.current) setCapturing(false);
      setCountdown(null);
    }
  }, [burst, grabFrame, onCapture, promptIndex, prompts, runCountdown]);

  // Auto-capture: run the countdown as soon as the camera is live, so a check-in
  // does not need a second tap. It fires once per open — if the grab fails, the
  // Capture button stays for a manual retry rather than looping on its own.
  useEffect(() => {
    if (!open || !autoCapture || !ready || error || autoStartedRef.current) return;
    autoStartedRef.current = true;
    collect();
  }, [open, autoCapture, ready, error, collect]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl"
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

        {currentPrompt && !error && (
          <p className="mt-2 text-xs font-semibold text-primary/70">
            {totalFrames > 1 ? `${Math.min(promptIndex + 1, totalFrames)} of ${totalFrames} · ` : ''}
            {currentPrompt}
          </p>
        )}

        {/* Live preview */}
        <div className="relative mt-3 aspect-[3/4] w-full overflow-hidden rounded-2xl bg-black">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full scale-x-[-1] object-cover"
          />

          {/* Framing guide */}
          {ready && !error && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-3/5 w-2/3 rounded-[50%] border-2 border-dashed border-white/60" />
            </div>
          )}

          {countdown !== null && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
              <span className="text-6xl font-black text-white drop-shadow-lg">{countdown}</span>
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

        {previews.length > 0 && (
          <div className="mt-3 flex items-center gap-2">
            {previews.map((preview, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${preview.slice(-24)}-${index}`}
                src={preview}
                alt={`Captured frame ${index + 1}`}
                className="h-12 w-12 rounded-lg object-cover ring-2 ring-emerald-300"
              />
            ))}
            {previews.length < totalFrames && (
              <span className="text-[11px] text-primary/50">
                {totalFrames - previews.length} more to go
              </span>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {!error && (
            <Button
              onClick={collect}
              disabled={!ready || capturing || countdown !== null}
              className="h-11 w-full rounded-xl text-sm font-bold"
            >
              {capturing || countdown !== null
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Capturing…</>
                : previews.length > 0
                  ? <><Check className="mr-2 h-4 w-4" /> Capture next</>
                  : <><Camera className="mr-2 h-4 w-4" /> {autoCapture ? 'Capture now' : 'Capture'}</>}
            </Button>
          )}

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
