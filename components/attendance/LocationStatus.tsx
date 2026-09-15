'use client';

import { useState } from 'react';
import {
  AlertTriangle, Check, CheckCircle2, Copy, Loader2, LocateFixed, MapPin, X, XCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  type AttendancePolicy, type LocationReadiness, type PositionResult,
  distanceMetres, getDeviceLabel,
} from '@/lib/attendance';

type Tone = 'ok' | 'warn' | 'bad' | 'muted';

interface Status {
  tone: Tone;
  label: string;
  detail: string;
}

const TONE_STYLES: Record<Tone, string> = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  warn: 'border-amber-200 bg-amber-50 text-amber-700',
  bad: 'border-red-200 bg-red-50 text-red-700',
  muted: 'border-primary/10 bg-white text-primary/60',
};

interface LocationStatusProps {
  readiness: LocationReadiness | null;
  policy?: AttendancePolicy;
  fix: PositionResult | null;
  errorCode: string | null;
  errorMessage: string | null;
  testing: boolean;
  onTest: () => void;
}

/**
 * Shows whether the browser will actually let us read a location *before* the
 * user taps Clock in.
 *
 * This replaces a static "Location verified" badge that claimed success before
 * any fix had been taken, and it separates the failure modes the old code
 * merged into a single misleading "permission required" message.
 */
export default function LocationStatus({
  readiness,
  policy,
  fix,
  errorCode,
  errorMessage,
  testing,
  onTest,
}: LocationStatusProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const branch = policy?.branch;
  const distance =
    fix && branch?.configured && branch.latitude !== null && branch.longitude !== null
      ? distanceMetres(
          { latitude: fix.latitude, longitude: fix.longitude },
          { latitude: branch.latitude, longitude: branch.longitude },
        )
      : null;

  const status: Status = (() => {
    if (errorCode) {
      // Every code in `LOCATION_ERROR_CODES` needs a label here: the fallback
      // below is the meaningless "Location problem", which is what
      // `location_required` used to render as. That code arrives from the server
      // when the radius applies and the request carried no coordinates, and
      // from `getPosition()` when the browser fails for an unknown reason.
      const friendly: Record<string, string> = {
        insecure_context: 'Needs a secure (https) connection',
        location_permission_denied: 'Blocked in browser settings',
        location_unavailable: 'No location fix available',
        location_timeout: 'Location timed out',
        location_unsupported: 'Not supported on this device',
        location_required: 'Location is required',
      };
      return {
        tone: 'bad',
        label: friendly[errorCode] ?? 'Location problem',
        detail: errorMessage ?? 'Location could not be read.',
      };
    }
    if (!readiness) {
      return { tone: 'muted', label: 'Checking location…', detail: 'Reading browser permissions.' };
    }
    if (!readiness.secureContext) {
      return {
        tone: 'bad',
        label: 'Needs a secure connection',
        detail: `Location is blocked on ${readiness.origin}. Open the site over https:// (or on localhost).`,
      };
    }
    if (!readiness.supported) {
      return {
        tone: 'bad',
        label: 'Not supported on this device',
        detail: 'This browser cannot provide a location, so check-in is not possible here.',
      };
    }
    if (readiness.permission === 'denied') {
      return {
        tone: 'bad',
        label: 'Blocked in browser settings',
        detail: 'Open the lock icon in the address bar, set Location to Allow, then reload.',
      };
    }
    if (policy && !policy.require_geo_fence) {
      return {
        tone: 'muted',
        label: 'Location not required',
        detail: 'This restaurant does not enforce a check-in radius.',
      };
    }
    if (policy && policy.require_geo_fence && !policy.branch.configured) {
      return {
        tone: 'warn',
        label: 'Branch location not set',
        // Deliberately not naming a screen: the manager now sees the same
        // warning in the attendance policy tab with the map picker right there,
        // and for a branch row it is set from Branches instead.
        detail:
          'Your branch has no coordinates saved, so the radius is not being checked. '
          + 'Ask your manager to save the branch location.',
      };
    }
    if (distance !== null) {
      const radius = policy?.geo_radius_m ?? null;
      const inside = radius === null || distance <= radius;
      return {
        tone: inside ? 'ok' : 'warn',
        label: inside ? 'Inside check-in range' : 'Outside check-in range',
        detail:
          radius === null
            ? `${distance} m from the branch.`
            : `${distance} m from the branch (limit ${radius} m).`,
      };
    }
    if (readiness.permission === 'granted') {
      return {
        tone: 'ok',
        label: 'Location ready',
        detail: 'Tap Test location to confirm a fix before clocking in.',
      };
    }
    return {
      tone: 'muted',
      label: 'Location will be requested',
      detail: 'Your browser will ask for location permission when you clock in.',
    };
  })();

  const StatusIcon =
    status.tone === 'ok' ? CheckCircle2
      : status.tone === 'warn' ? AlertTriangle
        : status.tone === 'bad' ? XCircle
          : MapPin;

  const diagnostics = [
    'Attendance location diagnostics',
    `When: ${new Date().toISOString()}`,
    `Origin: ${readiness?.origin ?? (typeof window !== 'undefined' ? window.location.origin : '')}`,
    `Secure context: ${readiness ? (readiness.secureContext ? 'yes' : 'no') : 'unknown'}`,
    `Geolocation supported: ${readiness ? (readiness.supported ? 'yes' : 'no') : 'unknown'}`,
    `Browser permission: ${readiness?.permission ?? 'unknown'}`,
    `Branch coords configured: ${branch ? (branch.configured ? 'yes' : 'no') : 'unknown'}`,
    `Branch: ${branch?.latitude ?? '—'}, ${branch?.longitude ?? '—'}`,
    `Radius: ${policy?.geo_radius_m ?? '—'} m`,
    `Last fix: ${fix ? `${fix.latitude}, ${fix.longitude} (±${fix.accuracy ?? '?'} m, ${fix.tier})` : 'none'}`,
    `Distance to branch: ${distance === null ? '—' : `${distance} m`}`,
    `Last error: ${errorCode ?? 'none'}${errorMessage ? ` — ${errorMessage}` : ''}`,
    `Device: ${getDeviceLabel()}`,
    `User agent: ${typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown'}`,
  ].join('\n');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(diagnostics);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable — the sheet stays readable on screen */
    }
  };

  return (
    <div className="w-full sm:w-auto">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-left text-[11px] font-semibold transition hover:brightness-95 sm:w-auto ${TONE_STYLES[status.tone]}`}
      >
        <StatusIcon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{status.label}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Location diagnostics"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl sm:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <LocateFixed className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-bold text-primary">Location check</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-primary/50 hover:bg-primary/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className={`mt-3 flex items-start gap-2 rounded-xl border p-3 text-xs ${TONE_STYLES[status.tone]}`}>
              <StatusIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-bold">{status.label}</p>
                <p className="mt-0.5 leading-relaxed opacity-90">{status.detail}</p>
              </div>
            </div>

            <dl className="mt-3 divide-y divide-primary/5 rounded-xl border border-primary/10 text-xs">
              {[
                ['Secure connection', readiness ? (readiness.secureContext ? 'Yes' : 'No') : '…'],
                ['Browser permission', readiness?.permission ?? '…'],
                ['Branch coordinates', branch ? (branch.configured ? 'Saved' : 'Not set') : '…'],
                ['Check-in radius', policy?.geo_radius_m != null ? `${policy.geo_radius_m} m` : '—'],
                ['Last fix', fix ? `${fix.latitude}, ${fix.longitude}` : 'None yet'],
                ['Accuracy', fix?.accuracy != null ? `±${Math.round(fix.accuracy)} m` : '—'],
                ['Fix source', fix?.tier ?? '—'],
                ['Distance to branch', distance === null ? '—' : `${distance} m`],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-3 px-3 py-2">
                  <dt className="text-primary/50">{label}</dt>
                  <dd className="text-right font-semibold text-primary">{value}</dd>
                </div>
              ))}
            </dl>

            {errorMessage && (
              <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {errorMessage}
              </p>
            )}

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                onClick={onTest}
                disabled={testing}
                className="h-10 flex-1 rounded-xl text-xs font-bold"
              >
                {testing ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="mr-2 h-3.5 w-3.5" />}
                Test location
              </Button>
              <Button
                variant="outline"
                onClick={copy}
                className="h-10 flex-1 rounded-xl text-xs font-bold"
              >
                {copied ? <Check className="mr-2 h-3.5 w-3.5" /> : <Copy className="mr-2 h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy details'}
              </Button>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-primary/40">
              If you are still blocked, send the copied details to your manager — they identify the exact
              cause in one line.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
