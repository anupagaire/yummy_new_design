'use client';

import { AlertTriangle, ScanFace, ShieldCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { FaceStatus } from '@/lib/attendance';

interface FaceLockRowProps {
  face: FaceStatus | null;
  onSetup: () => void;
}

/**
 * Face-lock state on the clock card.
 *
 * Renders nothing when the restaurant has the feature off, so the page looks
 * exactly as it did before for those venues.
 */
export default function FaceLockRow({ face, onSetup }: FaceLockRowProps) {
  if (!face || face.mode === 'off') return null;

  // A card is worth more than a row, but this keeps the clock card compact.
  if (face.profile?.is_exempt_now) {
    return (
      <div className="flex items-center gap-3 border-t border-primary/10 bg-sky-50/60 px-4 py-3 sm:px-6">
        <ShieldCheck className="h-4 w-4 shrink-0 text-sky-600" />
        <p className="text-[11px] leading-relaxed text-sky-800">
          Face verification is not required for you — an exemption is on file. Your manager can remove
          it if that changes.
        </p>
      </div>
    );
  }

  if (face.enrolled) {
    const count = face.profile?.template_count ?? 0;
    return (
      <div className="flex items-center gap-3 border-t border-primary/10 bg-emerald-50/60 px-4 py-3 sm:px-6">
        <ScanFace className="h-4 w-4 shrink-0 text-emerald-600" />
        <p className="text-[11px] leading-relaxed text-emerald-800">
          <span className="font-bold">Face lock active</span>
          {count > 1 ? ` · ${count} angles on file` : ''}
          {face.liveness_required ? ' · liveness check on each clock in' : ''}
        </p>
      </div>
    );
  }

  // Not enrolled.
  const enforcementAt = face.enforcement_starts_at ? new Date(face.enforcement_starts_at) : null;
  const enforcing = face.required && (!enforcementAt || enforcementAt.getTime() <= Date.now());
  const available = face.available;

  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-amber-200 bg-amber-50/70 px-4 py-3 sm:px-6">
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-amber-900">
          {enforcing ? 'Face lock is required — set it up to clock in' : 'Set up face lock'}
        </p>
        <p className="text-[11px] leading-relaxed text-amber-700">
          {!available
            ? 'The server has face verification switched off right now, so you can still clock in. Your manager has been told.'
            : enforcementAt && !enforcing
              ? `Three quick photos now, and you are done. Required from ${enforcementAt.toLocaleDateString()}.`
              : 'Three quick photos. It stops someone clocking in for you.'}
        </p>
      </div>
      <Button
        size="sm"
        onClick={onSetup}
        disabled={!available}
        className="shrink-0 rounded-lg bg-amber-600 text-xs font-bold text-white hover:bg-amber-700"
      >
        Set up
      </Button>
    </div>
  );
}
