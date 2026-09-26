'use client';

import { useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, Loader2, ScanFace, ShieldCheck, X } from 'lucide-react';

import CameraCapture, { type CapturedFrame } from '@/components/attendance/CameraCapture';
import { Button } from '@/components/ui/button';
import { AttendanceRequestError, enrollFace } from '@/lib/attendance';

/**
 * Three captures from different angles.
 *
 * Text avoids "left"/"right" because the selfie preview is mirrored — telling
 * someone to turn left while their mirror image turns right is a classic source
 * of failed enrolments.
 */
const STEPS = [
  { prompt: 'Look straight at the camera', angle: 'front', motion: 'front' },
  { prompt: 'Now turn your head a little to one side', angle: 'left', motion: 'turn_left' },
  { prompt: 'Now the other side', angle: 'right', motion: 'turn_right' },
];

interface FaceEnrollModalProps {
  open: boolean;
  onClose: () => void;
  onEnrolled: (summary: { templates: number }) => void;
}

export default function FaceEnrollModal({ open, onClose, onEnrolled }: FaceEnrollModalProps) {
  const [consent, setConsent] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; code: string } | null>(null);

  if (!open) return null;

  const submit = async (frames: CapturedFrame[]) => {
    setCameraOpen(false);
    setBusy(true);
    setError(null);
    try {
      const result = await enrollFace({
        frames: frames.map((frame) => frame.blob),
        angles: STEPS.map((step) => step.angle),
        consent: true,
      });
      onEnrolled({ templates: result.templates });
    } catch (err: any) {
      const code = err instanceof AttendanceRequestError ? err.code : 'face_error';
      setError({ message: err?.message || 'Could not save your face profile.', code });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <CameraCapture
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={submit}
        prompts={STEPS.map((step) => step.prompt)}
        // Each pose is demonstrated with an animated face rather than only text,
        // so setup reads like a phone's face lock.
        motions={STEPS.map((step) => step.motion)}
        title="Set up face lock"
        // Enrolment is three guided captures: the camera fills the face outline
        // and shoots each angle on its own, so there is no shutter button to tap.
        autoCapture
        allowUploadFallback={false}
      />

      <div
        className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Set up face lock"
        onClick={onClose}
      >
        <div
          className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <ScanFace className="h-5 w-5 text-primary" />
              <h2 className="text-base font-bold text-primary">Set up face lock</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1 text-primary/50 hover:bg-primary/5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-primary/60">
            We set up face lock now. When you clock in, the camera recognises you in about a second —
            that is what stops someone clocking in for you from their own phone.
          </p>

          {error && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error.message}</span>
            </div>
          )}

          <ul className="mt-3 space-y-1.5 rounded-xl border border-primary/10 bg-primary/[0.02] p-3">
            {STEPS.map((step, index) => (
              <li key={step.angle} className="flex items-center gap-2 text-xs text-primary/70">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
                  {index + 1}
                </span>
                {step.prompt}
              </li>
            ))}
          </ul>

          <div className="mt-3 rounded-xl border border-primary/10 p-3">
            <p className="flex items-center gap-1.5 text-xs font-bold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" /> What we store
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-primary/55">
              A numerical face template — a set of numbers, not an image. Face matching is used only
              for attendance. You can ask your manager to delete it, and it is never shared outside
              this restaurant.
            </p>
          </div>

          <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-xl border border-primary/10 p-3 hover:bg-primary/[0.02]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#513012]"
            />
            <span className="text-xs text-primary/70">
              I agree to use face verification for my attendance record.
            </span>
          </label>

          <Button
            onClick={() => setCameraOpen(true)}
            disabled={!consent || busy}
            className="mt-4 h-11 w-full rounded-xl text-sm font-bold"
          >
            {busy
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…</>
              : <><Camera className="mr-2 h-4 w-4" /> Start setup</>}
          </Button>

          <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-primary/40">
            <CheckCircle2 className="h-3 w-3" /> Takes about 20 seconds
          </p>
        </div>
      </div>
    </>
  );
}
