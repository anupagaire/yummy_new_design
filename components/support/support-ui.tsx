'use client';

import { ReactNode, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Clock, Star } from 'lucide-react';

/** Restaurant-side support notification types (bell + unread dots). */
export const RESTAURANT_SUPPORT_TYPES = ['support_ticket_reply', 'support_ticket_status'];
/** Super-admin support notification types. */
export const ADMIN_SUPPORT_TYPES = ['support_ticket_new', 'support_ticket_activity'];
/** Every support notification type — pages reload when one arrives over SSE. */
export const ALL_SUPPORT_TYPES = [...RESTAURANT_SUPPORT_TYPES, ...ADMIN_SUPPORT_TYPES];

export function isSupportNotification(type: string) {
  return typeof type === 'string' && type.startsWith('support_ticket');
}

// ── Relative time ────────────────────────────────────────────────────────────

export function relTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Date.now() - then;
  const min = Math.round(diff / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.round(hr / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Human duration like "3h 12m left" from an ISO deadline (now-relative). */
export function fmtRemaining(deadlineIso: string, overdue: boolean): string {
  const deadline = new Date(deadlineIso).getTime();
  if (Number.isNaN(deadline)) return '';
  const diff = Math.abs(deadline - Date.now());
  const hrs = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const base = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  return overdue ? `overdue by ${base}` : `${base} left`;
}

// ── Avatar (initials / uploaded image) ──────────────────────────────────────

export function avatarInitials(name: string | null | undefined, email?: string | null | undefined): string {
  const src = (name || email || '?').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

/** Deterministic hue for a name/email — inline styles can't be purged by Tailwind. */
export function avatarHue(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash % 360;
}

export function Avatar({ name, email, src, className = 'h-9 w-9 text-xs', rounded = 'rounded-full' }: {
  name?: string | null;
  email?: string | null;
  src?: string | null;
  className?: string;
  rounded?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const key = name || email || '?';

  if (src && !imgError) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-gray-100 ${rounded} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={name || 'avatar'}
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-semibold text-white ${rounded} ${className}`}
      style={{ backgroundColor: `hsl(${avatarHue(key)}, 55%, 42%)` }}
    >
      {avatarInitials(name, email)}
    </span>
  );
}

// ── Badges ──────────────────────────────────────────────────────────────────

export const STATUS_TONE: Record<string, string> = {
  open: 'bg-sky-50 text-sky-700 border-sky-200',
  in_progress: 'bg-amber-50 text-amber-700 border-amber-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  closed: 'bg-gray-100 text-gray-600 border-gray-200',
};

export function StatusBadge({ status, label, className = '' }: { status: string; label?: string; className?: string }) {
  return (
    <Badge variant="outline" className={`${STATUS_TONE[status] || ''} ${className}`}>
      {label || status.replace('_', ' ')}
    </Badge>
  );
}

export function PriorityBadge({ priority, small }: { priority: string; small?: boolean }) {
  if (priority !== 'high') return null;
  return (
    <Badge className={`bg-amber-100 text-amber-800 border-amber-200 ${small ? 'text-[10px] px-1.5 py-0' : ''}`}>
      <Star className={`${small ? 'h-2.5 w-2.5' : 'h-3 w-3'} mr-0.5 fill-amber-500 text-amber-500`} /> Priority
    </Badge>
  );
}

/** SLA countdown chip shown to super admins on unanswered priority tickets. */
export function SlaChip({ dueAt, overdue }: { dueAt: string | null; overdue: boolean }) {
  if (!dueAt) return null;
  return (
    <Badge
      variant="outline"
      className={
        overdue
          ? 'bg-red-50 text-red-700 border-red-200'
          : 'bg-cyan-50 text-cyan-700 border-cyan-200'
      }
    >
      <Clock className="h-3 w-3 mr-1" /> {fmtRemaining(dueAt, overdue)}
    </Badge>
  );
}

// ── Stat card ───────────────────────────────────────────────────────────────

export function StatCard({ icon, label, value, tone = 'bg-white border-gray-200 text-gray-700', onClick }: {
  icon: ReactNode;
  label: string;
  value: number | string;
  tone?: string;
  onClick?: () => void;
}) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      onClick={onClick}
      className={`${tone} border rounded-2xl px-4 py-3 flex items-center gap-3 shadow-sm min-w-[140px] ${onClick ? 'hover:-translate-y-0.5 hover:shadow transition-all text-left' : ''}`}
    >
      <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">{icon}</span>
      <span>
        <span className="block text-2xl font-bold leading-none">{value}</span>
        <span className="block text-[11px] uppercase tracking-wide text-gray-400 mt-1">{label}</span>
      </span>
    </Comp>
  );
}

/** Lightweight silent loader indicator (little 3-dot pulse). */
export function LivePulse({ live }: { live: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${live ? 'text-emerald-600' : 'text-gray-400'}`}>
      <span className={`relative flex h-2 w-2 ${live ? '' : 'opacity-40'}`}>
        {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${live ? 'bg-emerald-500' : 'bg-gray-300'}`} />
      </span>
      Live
    </span>
  );
}
