'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, PriorityBadge, SlaChip, StatusBadge } from '@/components/support/support-ui';
import {
  ChevronDown, ChevronLeft, Loader2, Paperclip, Send, X,
} from 'lucide-react';

export interface ThreadAttachment { id: number; url: string | null }
export interface ThreadAuthor {
  id: number; email: string; name: string | null; is_super_admin: boolean;
  avatar?: string | null;
}
export interface ThreadReply {
  id: number; body: string; created_on: string; is_staff_reply: boolean;
  author: ThreadAuthor | null; attachments: ThreadAttachment[];
}
export interface ThreadStatusEvent {
  id: number;
  actor: ThreadAuthor | null;
  from_status: string | null; to_status: string;
  from_label: string | null; to_label: string;
  created_on: string;
}
export interface ThreadTicket {
  id: number; number: string; restaurant: number; restaurant_name: string;
  category_label: string; subject: string; description: string;
  status: string; status_label: string; priority: string; priority_label: string;
  raised_by: ThreadAuthor | null; sla_due_at: string | null; is_sla_overdue: boolean;
  restaurant_avatar?: string | null;
  attachments: ThreadAttachment[]; created_on: string; updated_on: string;
  replies?: ThreadReply[]; status_events?: ThreadStatusEvent[];
}

const STATUS_CHOICES = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const CLUSTER_MS = 4 * 60 * 1000; // consecutive same-author messages within 4 min group
const AUTHOR_GRAY = '#8a8f98';

// ── tiny helpers ────────────────────────────────────────────────────────────

function clockOf(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function dayOf(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startToday.getTime() - startDay.getTime()) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) return d.toLocaleDateString([], { weekday: 'long' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function nameOf(a: ThreadAuthor | null | undefined): string {
  if (!a) return 'Support Team';
  const n = (a.name || '').trim();
  return n || a.email;
}

function avatarEmailOf(a: ThreadAuthor | null | undefined): string | null {
  return a?.email ?? null;
}

/** Track small screens (bottom-sheet mode) without a UI framework. */
function useIsMobile(breakpoint = 640): boolean {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [breakpoint]);
  return mobile;
}

// ── message model (one discriminated union for the whole timeline) ─────────

type ClusterPos = 'single' | 'first' | 'middle' | 'last';

interface RenderMsg {
  kind: 'message';
  key: string;
  own: boolean;
  author: ThreadAuthor | null | undefined;
  body: string;
  attachments: ThreadAttachment[];
  ts: number;
  createdAt: string;
  isOpening: boolean;
  clusterPos: ClusterPos;
  showTime: boolean;
}

interface StatusEntry {
  kind: 'status';
  key: string;
  text: string;
  sub?: string;
  ts: number;
  createdAt: string;
}

interface DividerEntry {
  kind: 'divider';
  key: string;
  label: string;
}

type Renderable = RenderMsg | StatusEntry | DividerEntry;

export default function TicketThreadDialog({
  ticket, admin, loading, onClose, onUpdated,
}: {
  ticket: ThreadTicket;
  admin?: boolean;
  loading?: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const isMobile = useIsMobile(640);
  const [isDark, setIsDark] = useState(false)
useEffect(() => {
  const check = () =>
    setIsDark(document.documentElement.classList.contains('dark'))
  check()
  const observer = new MutationObserver(check)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
  return () => observer.disconnect()
}, [])
  const [replyBody, setReplyBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [busyStatus, setBusyStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [newSinceScroll, setNewSinceScroll] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const atBottomRef = useRef(true);
  const lastCountRef = useRef(0);

  // Colors by role — restaurant chats in green, support replies in indigo so
  // "who is who" is instantly readable (kept even in dark themes via inline).
  const brandColor = admin ? '#4f46e5' : '#059669';
  const brandDark = admin ? '#4338ca' : '#047857';

  // ── Build the messenger timeline: status pills + day pills + clusters ─────
  const renders = useMemo(() => {
    const replies = (ticket.replies ?? []) as ThreadReply[];
    const events = (ticket.status_events ?? []) as ThreadStatusEvent[];

    const messages: RenderMsg[] = replies.map((r, i) => ({
      kind: 'message',
      key: `m${r.id || i}`,
      own: admin ? r.is_staff_reply : !r.is_staff_reply,
      author: admin
        ? r.is_staff_reply
          ? r.author
          : (r.author ?? ticket.raised_by)
        : r.is_staff_reply
          ? r.author
          : (r.author ?? ticket.raised_by),
      body: r.body,
      attachments: r.attachments,
      ts: new Date(r.created_on).getTime(),
      createdAt: r.created_on,
      isOpening: false,
      clusterPos: 'single',
      showTime: false,
    }));

    // Opening message = the ticket description (restaurant side always).
    const opening: RenderMsg = {
      kind: 'message',
      key: 'opening',
      own: !admin,
      author: ticket.raised_by,
      body: ticket.description,
      attachments: ticket.attachments,
      ts: new Date(ticket.created_on).getTime(),
      createdAt: ticket.created_on,
      isOpening: true,
      clusterPos: 'single',
      showTime: false,
    };

    // Status pills (old tickets created before logging have none → synthesize
    // an "opened" pill so the timeline still reads correctly).
    const pills: StatusEntry[] = [];
    const sortedEvents = [...events].sort((a, b) => new Date(a.created_on).getTime() - new Date(b.created_on).getTime());
    if (sortedEvents.length) {
      for (const ev of sortedEvents) {
        const actor = nameOf(ev.actor);
        const text = ev.from_status
          ? `${actor} changed status to ${ev.to_label}`
          : `${actor} opened this ticket`;
        const isReopen = ev.from_status === 'resolved' || ev.from_status === 'closed';
        pills.push({
          kind: 'status',
          key: `s${ev.id}`,
          text,
          sub: isReopen ? 'Ticket reopened' : undefined,
          ts: new Date(ev.created_on).getTime(),
          createdAt: ev.created_on,
        });
      }
    } else {
      const who = nameOf(ticket.raised_by);
      pills.push({
        kind: 'status',
        key: 's-opening-fallback',
        text: `${who} opened this ticket`,
        ts: new Date(ticket.created_on).getTime(),
        createdAt: ticket.created_on,
      });
    }

    // One ascending timeline: opening event first, then opening message, then
    // replies + transitions interleaved by time.
    const all: (RenderMsg | StatusEntry)[] = [...pills, opening, ...messages];
    all.sort((a, b) => {
      if (a.ts !== b.ts) return a.ts - b.ts;
      // Equal timestamps: status pills first, then opening, then replies.
      const order = { status: 0 } as Record<string, number>;
      return (order[a.kind] ?? 1) - (order[b.kind] ?? 1);
    });

    // Annotate clusters + day/hour separators.
    const out: Renderable[] = [];
    let cluster: RenderMsg[] = [];
    let prevTs: number | null = null;
    let prevAuthorEmail: string | null = null;
    let prevDay = '';

    const flushCluster = () => {
      if (!cluster.length) return;
      cluster.forEach((m, i) => {
        m.clusterPos = cluster.length === 1 ? 'single' : i === 0 ? 'first' : i === cluster.length - 1 ? 'last' : 'middle';
        m.showTime = i === cluster.length - 1;
      });
      out.push(...cluster);
      cluster = [];
    };

    for (const entry of all) {
      // Day / big-gap divider before any entry that starts a new section.
      if (prevTs !== null) {
        const d = dayOf(entry.createdAt);
        const gap = entry.ts - prevTs;
        if (d !== prevDay || gap >= 60 * 60 * 1000) {
          out.push({ kind: 'divider', key: `div${entry.key}`, label: gap >= 60 * 60 * 1000 ? `${d} · ${clockOf(entry.createdAt)}` : d });
        }
      }

      if (entry.kind === 'status') {
        flushCluster();
        out.push(entry);
        prevDay = dayOf(entry.createdAt);
        prevAuthorEmail = null;
        prevTs = entry.ts;
        continue;
      }

      const authorEmail = avatarEmailOf(entry.author) ?? `self:${entry.own}`;
      const sameCluster =
        prevAuthorEmail !== null &&
        prevAuthorEmail === authorEmail &&
        entry.ts - (prevTs ?? entry.ts) <= CLUSTER_MS;
      if (!sameCluster) flushCluster();
      cluster.push(entry as RenderMsg);
      prevAuthorEmail = authorEmail;
      prevDay = dayOf(entry.createdAt);
      prevTs = entry.ts;
    }
    flushCluster();
    // NB: do NOT reset lastCountRef here. The dialog remounts on every open,
    // so the scroll effect re-anchors on mount anyway; resetting on every
    // ticket prop swap (background SSE/poll refetch) made the effect think
    // it was a fresh open and force-scrolled the user away from history.

    return out;
  }, [ticket, admin]);

  const messageCount = useMemo(() => renders.filter((r) => r.kind === 'message').length, [renders]);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
    setAtBottom(true);
    atBottomRef.current = true;
    setNewSinceScroll(0);
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
    if (near !== atBottomRef.current) {
      atBottomRef.current = near;
      setAtBottom(near);
    }
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && lastCountRef.current === 0) {
      requestAnimationFrame(() => scrollToBottom());
    } else if (messageCount > lastCountRef.current) {
      if (atBottomRef.current) requestAnimationFrame(() => scrollToBottom());
      else setNewSinceScroll((c) => c + (messageCount - lastCountRef.current));
    }
    lastCountRef.current = messageCount;
  }, [messageCount, scrollToBottom]);

  const changeStatus = async (next: string) => {
    if (next === ticket.status) return;
    setBusyStatus(next);
    setError(null);
    try {
      const res = await apiFetch(`/api/v1/support/tickets/${ticket.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to update status');
      }
      onUpdated();
    } catch (err: any) {
      setError(err?.message || 'Failed to update status');
    } finally {
      setBusyStatus(null);
    }
  };

  const sendReply = async () => {
    if (!replyBody.trim() && !file) return;
    setSending(true);
    setError(null);
    try {
      const body = new FormData();
      body.append('body', replyBody.trim());
      if (file) body.append('file', file);
      const res = await apiFetch(`/api/v1/support/tickets/${ticket.id}/reply/`, { method: 'POST', body });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to send reply');
      }
      setReplyBody('');
      setFile(null);
      setPreview(null);
      onUpdated();
    } catch (err: any) {
      setError(err?.message || 'Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  const pickFile = (f: File | null) => {
    setFile(f);
    if (f) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string);
      reader.readAsDataURL(f);
    } else setPreview(null);
  };

  const onComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      sendReply();
    }
  };

  const closedTicket = ticket.status === 'closed' || ticket.status === 'resolved';

  // ── container: full-screen sheet on mobile, centered column on desktop ────
  // NB: shadcn DialogContent carries Tailwind -translate-x/y-1/2 utilities which
  // compile to the CSS *translate* property (not transform) in Tailwind v4 — a
  // plain inline transform:'none' cannot cancel them. Reset both.
  const translateReset = { transform: 'none', translate: 'none' } as React.CSSProperties;
  const contentStyle: React.CSSProperties = isMobile
    ? {
        ...translateReset,
        position: 'fixed', top: 0, left: 0,
        width: '100vw', maxWidth: '100vw', height: '100dvh', maxHeight: '100dvh',
        margin: 0, borderRadius: 0,
        display: 'flex', flexDirection: 'column', padding: 0, gap: 0, overflow: 'hidden',
      }
    : {
        ...translateReset,
        transform: 'translate(-50%, -50%)',
        top: '50%', left: '50%',
        width: 'min(94vw, 760px)', maxWidth: 'min(94vw, 760px)',
        height: 'min(90vh, 900px)', maxHeight: 'min(90vh, 900px)',
        display: 'flex', flexDirection: 'column', padding: 0, gap: 0, overflow: 'hidden',
      };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !sending && !busyStatus) onClose(); }}>
      <DialogContent
        showCloseButton={false}
        className="w-full overflow-hidden p-0 gap-0"
        style={contentStyle}
      >
        {/* ── Compact header ─────────────────────────────────────────── */}
      <DialogHeader
  className="shrink-0 border-b text-left bg-white dark:bg-gray-900 dark:border-gray-800"
>
          <div className="flex items-center gap-2.5 px-3 sm:px-4 pt-3 pb-2.5">
            {isMobile && (
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 -ml-1 p-1 rounded-full hover:bg-gray-100 transition-colors"
                aria-label="Back to tickets"
              >
                <ChevronLeft className="h-5 w-5 text-gray-600" />
              </button>
            )}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <Avatar
                name={admin ? ticket.restaurant_name : (ticket.raised_by?.name || ticket.raised_by?.email)}
                email={admin ? null : ticket.raised_by?.email}
                src={admin ? ticket.restaurant_avatar : ticket.raised_by?.avatar}
                className="h-9 w-9 text-xs rounded-full shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <DialogTitle className="truncate text-[15px] sm:text-base leading-tight font-semibold" title={ticket.subject}>
                    {ticket.subject}
                  </DialogTitle>
                </div>
                {/* One truncated meta line — never wraps on mobile */}
                <DialogDescription
                  className="truncate text-[11px] sm:text-xs mt-0.5"
                  title={`${ticket.number} · ${ticket.category_label}${admin ? ` · ${ticket.restaurant_name}` : ''} · opened ${ticket.created_on ? new Date(ticket.created_on).toLocaleString() : ''}`}
                >
                  <span className="font-mono">{ticket.number}</span>
                  <span style={{ color: '#9ca3af' }}> · {ticket.category_label}</span>
                  {admin && <span style={{ color: '#9ca3af' }}> · {ticket.restaurant_name}</span>}
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <StatusBadge status={ticket.status} label={ticket.status_label} />
              {!isMobile && (
                <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-gray-100" aria-label="Close">
                  <X className="h-4 w-4 text-gray-500" />
                </button>
              )}
            </div>
          </div>

          {/* Admin quick-status strip — one horizontal row, never wraps */}
          {admin && (
            <div className="flex items-center gap-1.5 px-3 sm:px-4 pb-2.5 border-t border-gray-100 pt-2">
              <span className="text-[10px] font-bold uppercase tracking-wider mr-0.5 shrink-0" style={{ color: '#9ca3af' }}>Status</span>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" style={{ scrollbarWidth: 'none' }}>
                {STATUS_CHOICES.map((s) => (
                  <Button
                    key={s.value} size="sm"
                    variant={ticket.status === s.value ? 'default' : 'outline'}
                    className="h-7 px-2.5 text-xs shrink-0"
                    disabled={busyStatus !== null}
                    onClick={() => changeStatus(s.value)}
                  >
                    {busyStatus === s.value && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                    {s.label}
                  </Button>
                ))}
                <span className="ml-1 shrink-0"><SlaChip dueAt={ticket.sla_due_at} overdue={ticket.is_sla_overdue} /></span>
              </div>
            </div>
          )}
        </DialogHeader>

        {error && (
          <p className="shrink-0 px-4 py-2 text-sm" style={{ color: '#dc2626', backgroundColor: '#fef2f2' }}>{error}</p>
        )}

       <div
  ref={scrollRef}
  onScroll={handleScroll}
  className="relative flex-1 min-h-0 overflow-y-auto px-2.5 sm:px-4 py-3 sm:py-4 bg-[#efeae2] dark:bg-[#0b141a]"
>
          <div className="flex flex-col gap-0.5">
            {renders.map((entry) => {
              if (entry.kind === 'divider') {
                return (
                  <div key={entry.key} className="flex justify-center my-2.5">
<span
  className="text-[10px] font-medium px-2.5 py-1 rounded-full text-gray-600 dark:text-gray-300 bg-white/85 dark:bg-gray-700/80"
>                      {entry.label}
                    </span>
                  </div>
                );
              }
              if (entry.kind === 'status') {
                return (
                  <div key={entry.key} className="flex justify-center my-2.5 px-4">
                    <div className="flex flex-col items-center">
                      <span className="text-[10.5px] px-2.5 py-1 rounded-full text-center max-w-full" style={{ color: '#4b5563', backgroundColor: 'rgba(255,255,255,0.92)', boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }}>
                        {entry.text}
                      </span>
                      <span className="text-[9px] mt-0.5 text-gray-500 dark:text-gray-400">{clockOf(entry.createdAt)}</span>
                    </div>
                  </div>
                );
              }
              return <MessageBubble key={entry.key} m={entry} brandColor={brandColor} brandDark={brandDark} />;
            })}
          </div>

          {!atBottom && (
            <button
              type="button"
              onClick={() => scrollToBottom(true)}
              className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 shadow-lg transition-colors z-10"
              style={{ backgroundColor: '#1A0D06', color: '#fff' }}
            >
              <ChevronDown className="w-3.5 h-3.5" /> Jump to latest
              {newSinceScroll > 0 && (
                <span className="ml-0.5 h-4 min-w-4 px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center" style={{ backgroundColor: '#fff', color: '#1A0D06' }}>
                  {newSinceScroll}
                </span>
              )}
            </button>
          )}
        </div>

        {/* ── Composer (safe-area aware) ─────────────────────────────── */}
        <div
          className="shrink-0 border-t px-2.5 sm:px-4 pt-2.5"
          style={{ backgroundColor: '#ffffff', paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
        >
          {preview && (
            <div className="flex items-center gap-2 mb-2 w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="attachment preview" className="h-12 w-12 object-cover rounded-lg border" />
              <button type="button" onClick={() => pickFile(null)} className="p-1 text-gray-400 hover:text-gray-600" title="Remove attachment">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <div className="flex items-end gap-1.5">
            <div
              className="flex-1 flex items-end gap-1 rounded-3xl border px-2 py-1.5 transition-shadow"
              style={{ backgroundColor: '#f3f4f6', borderColor: 'transparent' }}
            >
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="shrink-0 p-1.5 rounded-full hover:bg-gray-200/70 transition-colors"
                title="Attach screenshot"
                style={{ color: '#4b5563' }}
              >
                <Paperclip className="h-5 w-5" />
              </button>
              <Textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                onKeyDown={onComposerKeyDown}
                rows={Math.min(4, Math.max(1, replyBody.split('\n').length))}
                placeholder={closedTicket ? 'Message reopens the ticket…' : (admin ? 'Reply to the restaurant…' : 'Write a message…')}
                className="flex-1 min-h-[24px] max-h-28 resize-none border-0 bg-transparent px-0.5 py-1 text-base leading-snug focus-visible:ring-0"
                style={{ color: '#111827', caretColor: '#111827' }}
              />
            </div>
            <button
              type="button"
              onClick={sendReply}
              disabled={sending || (!replyBody.trim() && !file)}
              className="h-10 w-10 shrink-0 rounded-full flex items-center justify-center transition-all disabled:opacity-35"
              style={{ backgroundColor: brandColor, color: '#fff' }}
              title="Send (Enter)"
            >
              {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 -ml-0.5" />}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── One WhatsApp-style bubble row ───────────────────────────────────────────

function MessageBubble({ m, brandColor, brandDark }: {
  m: RenderMsg;
  brandColor: string;
  brandDark: string;
}) {
  const authorName = nameOf(m.author);
  const isSelfBubble = m.own; // own = the current dashboard's side

  // Radius pattern: outer side fully round, avatar side stacked within cluster.
  let radius = '16px 16px 16px 16px';
  if (isSelfBubble) {
    // avatar on the right → stack the right corners
    radius =
      m.clusterPos === 'first' ? '16px 16px 8px 16px'
        : m.clusterPos === 'middle' ? '16px 8px 8px 16px'
          : m.clusterPos === 'last' ? '16px 8px 16px 16px'
            : '16px 16px 16px 16px';
  } else {
    radius =
      m.clusterPos === 'first' ? '16px 16px 16px 8px'
        : m.clusterPos === 'middle' ? '8px 16px 16px 8px'
          : m.clusterPos === 'last' ? '8px 16px 16px 16px'
            : '16px 16px 16px 16px';
  }

  // Detect dark mode via Tailwind class on <html>
const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

const bubbleColor = isSelfBubble ? brandColor : (isDark ? '#1f2937' : '#ffffff');
const borderColor = isSelfBubble ? brandDark : (isDark ? '#374151' : '#d1d5db');
const textColor = isSelfBubble ? '#ffffff' : (isDark ? '#f3f4f6' : '#111827');
  const bubbleStyle: React.CSSProperties = {
    backgroundColor: bubbleColor,
    border: `1px solid ${borderColor}`,
    color: textColor,
    borderRadius: radius,
  };

  return (
    <div className={`flex items-end w-full ${isSelfBubble ? 'justify-end' : 'justify-start'}`} style={{ gap: 6 }}>
      {/* other side: avatar far LEFT, then bubble. own side: avatar far RIGHT */}
      <div className="flex flex-row items-end shrink-0" style={isSelfBubble ? { order: 2 } : { order: 0 }}>
        <Avatar
          name={authorName}
          email={avatarEmailOf(m.author)}
          src={m.author?.avatar}
          className="h-7 w-7 sm:h-8 sm:w-8 text-[10px] rounded-full shrink-0"
        />
      </div>

      <div className="flex flex-col min-w-0" style={{ maxWidth: 'min(78%, 480px)', order: isSelfBubble ? 1 : 1 }}>
        {/* author name — first of a non-self cluster only */}
        {!isSelfBubble && m.clusterPos !== 'middle' && (
          <span className="text-[10px] font-semibold px-1 pb-0.5 truncate text-[#6b7280]" style={{ color: '', maxWidth: 220 }}>
            {authorName}
          </span>
        )}
        <div className="relative" style={bubbleStyle}>
          <div className="px-3 py-1.5 sm:px-3.5 sm:py-2" style={{ paddingBottom: m.showTime ? 20 : undefined }}>
            {m.body ? (
              <p className="text-[14px] sm:text-[15px] whitespace-pre-wrap break-words leading-relaxed" style={{ color: textColor }}>
                {m.body}
              </p>
            ) : (
              <p className="text-[14px] italic" style={{ color: isSelfBubble ? 'rgba(255,255,255,0.85)' : '#6b7280' }}>[attachment only]</p>
            )}
            {m.attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {m.attachments.map((a) => a.url && (
                  <a key={a.id} href={a.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.url} alt="attachment" className="max-h-44 sm:max-h-56 max-w-full object-cover rounded-lg" style={{ border: `1px solid ${isSelfBubble ? 'rgba(255,255,255,0.35)' : '#e5e7eb'}` }} />
                  </a>
                ))}
              </div>
            )}
          </div>
          {m.showTime && (
            <span
              className="absolute right-2 text-[9.5px] leading-none select-none"
              style={{ bottom: 6, color: isSelfBubble ? 'rgba(255,255,255,0.75)' : '#9ca3af' }}
            >
              {clockOf(m.createdAt)}
            </span>
          )}
        </div>


      </div>
    </div>
  );
}

export function ThreadSkeleton() {
  return (
    <div className="h-[88vh] sm:max-w-2xl flex flex-col gap-4 bg-white rounded-2xl">
      <Skeleton className="h-16 w-full" />
      <div className="flex-1 px-4 space-y-3">
        <Skeleton className="h-10 w-2/3 ml-auto rounded-full" />
        <Skeleton className="h-16 w-1/2 ml-auto rounded-2xl" />
        <Skeleton className="h-14 w-3/5 rounded-2xl" />
        <Skeleton className="h-16 w-2/3 ml-auto rounded-2xl" />
        <Skeleton className="h-10 w-1/2 rounded-2xl" />
      </div>
      <div className="mt-auto"><Skeleton className="h-12 w-full" /></div>
    </div>
  );
}
