'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { apiFetch } from '@/lib/api';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  PriorityBadge, RESTAURANT_SUPPORT_TYPES, StatusBadge, StatCard, isSupportNotification, relTime,
} from '@/components/support/support-ui';
import TicketThreadDialog from '@/components/support/ticket-thread';
import {
  LifeBuoy, Plus, RefreshCw, Send, Paperclip, Loader2, X, ChevronLeft, ChevronRight,
  Search, MessagesSquare, CheckCircle2, Hourglass, CircleDashed, ImageIcon,
} from 'lucide-react';

const PAGE_SIZE = 20;

interface AttachmentDto { id: number; url: string | null }
interface ReplyDto {
  id: number; body: string; created_on: string; is_staff_reply: boolean;
  author: { id: number; email: string; name: string | null; is_super_admin: boolean } | null;
  attachments: AttachmentDto[];
}
interface TicketDto {
  id: number; number: string; restaurant: number; restaurant_name: string;
  category: string; category_label: string; subject: string; description: string;
  status: string; status_label: string; priority: string; priority_label: string;
  raised_by: { id: number; email: string; name: string | null; is_super_admin: boolean } | null;
  first_response_at: string | null; sla_due_at: string | null; is_sla_overdue: boolean;
  reply_count: number; attachments: AttachmentDto[];
  created_on: string; updated_on: string; replies?: ReplyDto[];
}
interface MetaDto {
  categories: { value: string; label: string }[];
  priority_support_entitled: boolean;
  sla_hours: number;
}

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

function TicketListInner() {
  const { profile } = useAuth();
  const searchParams = useSearchParams();
  const focusId = searchParams.get('focus');
  const { notifications, markReadByType } = useNotifications();
  const realtime = useRealtimeStream();
  const sseConnected = realtime?.connected === true;

  const [tickets, setTickets] = useState<TicketDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<MetaDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [livePing, setLivePing] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [detail, setDetail] = useState<TicketDto | null>(null);
  const openedFocusRef = useRef(false);
  // Id of the currently-open thread drawer — lets SSE-triggered refetches
  // refresh the open conversation, not just the list behind it.
  const detailIdRef = useRef<number | null>(null);

  const loadTickets = useCallback(async (
    page = 1, status = statusFilter, cat = categoryFilter, silent = false,
    refetchOpenDetail = false,
  ) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
      if (status !== 'all') query.set('status', status);
      if (cat !== 'all') query.set('category', cat);
      const res = await apiFetch(`/api/v1/support/tickets/?${query.toString()}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to load support tickets');
      }
      const data = await res.json();
      setTickets(data.results ?? []);
      setTotalCount(data.count ?? 0);
      setCurrentPage(page);
      // A live refetch (SSE/poll) refreshes the open thread drawer too, with a
      // full detail fetch (replies/status_events) — never with list rows.
      if (refetchOpenDetail && detailIdRef.current != null) {
        const dres = await apiFetch(`/api/v1/support/tickets/${detailIdRef.current}/`);
        if (dres.ok) setDetail(await dres.json());
      }
    } catch (err: any) {
      if (!silent) setError(err?.message || 'Something went wrong loading tickets.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  const loadCounts = useCallback(async () => {
    const counts: Record<string, number> = { all: 0 };
    try {
      const entries = await Promise.all(
        STATUS_FILTERS.filter((s) => s.value !== 'all').map(async (s) => {
          const res = await apiFetch(`/api/v1/support/tickets/?status=${s.value}&page_size=1`);
          if (!res.ok) return { value: s.value, count: 0 };
          const data = await res.json();
          return { value: s.value, count: data.count ?? 0 };
        }),
      );
      for (const e of entries) counts[e.value] = e.count;
      counts.all = Object.values(counts).reduce((a, b) => a + b, 0);
    } catch { /* stats are decorative */ }
    setStatusCounts(counts);
  }, []);

  const loadMeta = useCallback(async () => {
    try {
      const res = await apiFetch('/api/v1/support/tickets/meta/');
      if (res.ok) setMeta(await res.json());
    } catch { /* non-critical */ }
  }, []);

  useEffect(() => { loadTickets(1, statusFilter, categoryFilter); }, [statusFilter, categoryFilter, loadTickets]);
  useEffect(() => { loadCounts(); loadMeta(); }, [loadCounts, loadMeta]);

  // Live SSE: any support notification means something changed — reload silently.
  // `focus` additionally refetches the open thread drawer so new messages,
  // status pills and reopening show up in realtime while the user is reading
  // the conversation (loadTickets refetches detail via the retrieve endpoint).
  const refreshAll = useCallback((silent = true, focus = false) => {
    loadCounts();
    loadTickets(currentPage, statusFilter, categoryFilter, silent, focus);
  }, [loadTickets, loadCounts, currentPage, statusFilter, categoryFilter]);

  useEffect(() => {
    if (!realtime) return;
    return realtime.subscribe<any>('notification', (ev) => {
      if (isSupportNotification(ev?.notification_type || ev?.type || '')) {
        setLivePing(true);
        // `focus` is a no-op when no drawer is open (detailIdRef is null).
        refreshAll(true, true);
        window.setTimeout(() => setLivePing(false), 3000);
      }
    });
  }, [realtime, refreshAll]);

  // Fallback polling: fast when SSE is down, slower heartbeat when it's live.
  useEffect(() => {
    const intervalMs = sseConnected ? 45_000 : 12_000;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshAll(true, true);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [sseConnected, refreshAll]);

  // Unread support notifications per ticket (for the dot indicator).
  const unreadByTicket = useMemo(() => {
    const map = new Map<number, number>();
    for (const n of notifications) {
      if (!n.is_read && RESTAURANT_SUPPORT_TYPES.includes(n.notification_type)) {
        const ticketId = Number(n.data?.ticket_id);
        if (Number.isFinite(ticketId)) map.set(ticketId, (map.get(ticketId) || 0) + 1);
      }
    }
    return map;
  }, [notifications]);

  const openDetail = async (ticket: TicketDto) => {
    detailIdRef.current = ticket.id;
    setDetail(ticket);
    try {
      const res = await apiFetch(`/api/v1/support/tickets/${ticket.id}/`);
      if (res.ok) setDetail(await res.json());
    } catch { /* keep row data */ }
    // Mark this ticket's support notifications as read (bell + dot).
    markReadByType(RESTAURANT_SUPPORT_TYPES);
    refreshAll(true);
  };

  const refreshDetail = () => refreshAll(true, true);

  // Bell deep-link (?focus=): open that ticket once the list is loaded.
  useEffect(() => {
    if (focusId && !openedFocusRef.current && !loading && tickets.length) {
      const match = tickets.find((t) => String(t.id) === String(focusId));
      if (match) { openDetail(match); openedFocusRef.current = true; }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, tickets, loading]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter((t) =>
      t.subject.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.number.includes(q) ||
      t.restaurant_name.toLowerCase().includes(q),
    );
  }, [tickets, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1A0D06] flex items-center gap-2">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-cyan-500/20">
              <LifeBuoy className="w-5 h-5" />
            </span>
            Support Center
          </h1>
          <p className="text-sm text-gray-500 mt-1.5">
            Questions, bugs &amp; requests — replies land here, in the bell and your email.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ConnectionDot connected={sseConnected} ping={livePing} />
          <Button variant="outline" size="sm" onClick={() => refreshAll(false)}>
            <RefreshCw className="w-4 h-4 mr-1" /> Refresh
          </Button>
          <Button size="sm" className="shadow-sm" onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-1" /> New Ticket
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={<CircleDashed className="w-5 h-5" />} label="Open" value={statusCounts.open ?? '–'} onClick={() => setStatusFilter('open')} />
        <StatCard icon={<Hourglass className="w-5 h-5" />} label="In progress" value={statusCounts.in_progress ?? '–'} onClick={() => setStatusFilter('in_progress')} />
        <StatCard icon={<CheckCircle2 className="w-5 h-5" />} label="Resolved" value={statusCounts.resolved ?? '–'} tone="bg-emerald-50/60 border-emerald-100 text-emerald-700" onClick={() => setStatusFilter('resolved')} />
        <StatCard icon={<MessagesSquare className="w-5 h-5" />} label="Total" value={statusCounts.all ?? '–'} onClick={() => setStatusFilter('all')} />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((s) => (
          <button key={s.value} type="button"
            onClick={() => { setStatusFilter(s.value); setCurrentPage(1); }}
            className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              statusFilter === s.value
                ? 'bg-[#1A0D06] text-white border-[#1A0D06] shadow-sm'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
            }`}>
            {s.label}
            {s.value !== 'all' && statusCounts[s.value] !== undefined && (
              <span className={`ml-1.5 ${statusFilter === s.value ? 'text-white/70' : 'text-gray-400'}`}>{statusCounts[s.value]}</span>
            )}
          </button>
        ))}

        <div className="flex items-center gap-2 ml-auto flex-wrap">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tickets…" className="pl-9 h-9 w-48 md:w-60" />
          </div>
          <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v); setCurrentPage(1); }}>
            <SelectTrigger className="h-9 w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All topics</SelectItem>
              {(meta?.categories ?? []).map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {/* List */}
      {loading && tickets.length === 0 ? (
        <div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}</div>
      ) : filtered.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center justify-center py-16 text-center px-6">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-cyan-100 to-blue-100 flex items-center justify-center mb-4">
              <LifeBuoy className="w-8 h-8 text-cyan-600" />
            </div>
            <p className="font-semibold text-gray-700">No tickets {statusFilter !== 'all' ? `that are ${statusFilter.replace('_', ' ')}` : 'yet'}</p>
            <p className="text-sm text-gray-500 mt-1 mb-5 max-w-sm">
              {search ? 'Nothing matches your search — try a different term.' : 'Need a hand with billing, a bug or a feature? Our team is one click away.'}
            </p>
            {!search && <Button onClick={() => setIsCreateOpen(true)}><Plus className="w-4 h-4 mr-1" /> Open a ticket</Button>}
          </div>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((t) => {
            const unread = unreadByTicket.get(t.id) || 0;
            return (
              <button key={t.id} type="button" onClick={() => openDetail(t)} className="w-full text-left group">
                <Card className={`hover:border-cyan-400/50 hover:shadow-md transition-all rounded-2xl ${unread ? 'border-cyan-300 ring-1 ring-cyan-200/70 bg-cyan-50/40' : ''}`}>
                  <div className="p-4">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className={`font-mono text-[11px] ${unread ? 'text-cyan-700 font-bold' : 'text-gray-400'}`}>{t.number}</span>
                      <PriorityBadge priority={t.priority} small />
                      <StatusBadge status={t.status} label={t.status_label} />
                      {unread > 0 && (
                        <span className="h-2 w-2 rounded-full bg-cyan-500 animate-pulse" title={`${unread} new update(s)`} />
                      )}
                      <span className="ml-auto flex items-center gap-2 text-[11px] text-gray-400 whitespace-nowrap">
                        {t.attachments.length > 0 && <Paperclip className="w-3 h-3" />}
                        <span>{relTime(t.updated_on || t.created_on)}</span>
                      </span>
                    </div>

                    <p className="font-semibold text-gray-800 mt-2 group-hover:text-[#0e7490] transition-colors">
                      {unread > 0 && <span className="text-cyan-600 mr-1">•</span>}
                      {t.subject}
                    </p>
                    <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">{t.description}</p>

                    <div className="flex items-center gap-3 mt-2.5 text-[11px] text-gray-400">
                      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-500">{t.category_label}</span>
                      <span className="inline-flex items-center gap-1">
                        {t.reply_count > 0 ? (
                          <><MessagesSquare className="w-3 h-3 text-cyan-500" /> {t.reply_count} message{t.reply_count > 1 ? 's' : ''}</>
                        ) : (
                          <><Hourglass className="w-3 h-3" /> Awaiting first reply</>
                        )}
                      </span>
                      {t.first_response_at && <span className="hidden sm:inline">First reply {relTime(t.first_response_at)}</span>}
                    </div>
                  </div>
                </Card>
              </button>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => loadTickets(currentPage - 1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-gray-500">Page {currentPage} of {totalPages}</span>
              <Button variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => loadTickets(currentPage + 1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      {isCreateOpen && (
        <CreateTicketDialog
          meta={meta}
          onClose={() => setIsCreateOpen(false)}
          onCreated={() => { setIsCreateOpen(false); loadTickets(1, 'all', 'all'); loadCounts(); }}
        />
      )}

      {detail && (
        <TicketThreadDialog
          ticket={detail}
          admin={false}
          onClose={() => { detailIdRef.current = null; setDetail(null); }}
          onUpdated={refreshDetail}
        />
      )}
    </div>
  );
}

export default function RestaurantSupportPage() {
  return (
    <Suspense fallback={<div className="p-6 space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-28 w-full rounded-2xl" /><Skeleton className="h-28 w-full rounded-2xl" /></div>}>
      <TicketListInner />
    </Suspense>
  );
}

function ConnectionDot({ connected, ping }: { connected: boolean; ping: boolean }) {
  return (
    <span
      title={connected ? 'Connected — live updates via SSE' : 'Realtime disconnected — fallback polling active'}
      className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-full border ${
        connected ? 'text-emerald-600 border-emerald-200 bg-emerald-50' : 'text-amber-600 border-amber-200 bg-amber-50'
      }`}
    >
      <span className="relative flex h-2 w-2">
        {(connected || ping) && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${ping ? 'bg-emerald-500' : connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      </span>
      {ping ? 'Updated' : connected ? 'Live' : 'Reconnecting…'}
    </span>
  );
}

// ── Create ticket dialog ─────────────────────────────────────────────────────

function CreateTicketDialog({ meta, onClose, onCreated }: {
  meta: MetaDto | null;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [category, setCategory] = useState(meta?.categories?.[0]?.value ?? 'other');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('normal');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const entitled = !!meta?.priority_support_entitled;

  const pickFile = (f: File | null) => {
    setFile(f);
    if (f) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target?.result as string);
      reader.readAsDataURL(f);
    } else setPreview(null);
  };

  const submit = async () => {
    if (!subject.trim() || !description.trim()) { setError('Please add a subject and description.'); return; }
    setSubmitting(true);
    setError(null);
    try {
      const body = new FormData();
      body.append('category', category);
      body.append('subject', subject.trim());
      body.append('description', description.trim());
      body.append('priority', entitled && priority === 'high' ? 'high' : 'normal');
      if (file) body.append('file', file);
      const res = await apiFetch('/api/v1/support/tickets/', { method: 'POST', body });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const fieldError = err?.errors ? Object.values(err.errors)[0] : null;
        throw new Error((fieldError as any)?.toString?.() || err?.message || 'Failed to open ticket');
      }
      onCreated();
    } catch (err: any) {
      setError(err?.message || 'Failed to open ticket. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting) onClose(); }}>
      <DialogContent className="sm:max-w-xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center">
              <LifeBuoy className="w-5 h-5" />
            </span>
            <div>
              <DialogTitle>Open a Support Ticket</DialogTitle>
              <DialogDescription>
                We reply within 48h{entitled ? ' — ⭐ Priority Support gets a 4h response' : ''}. New tickets notify our team instantly.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">What do you need help with? *</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(meta?.categories ?? []).map((c) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Subject *</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Short summary, e.g. QR code not scanning" maxLength={200} />
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Describe the issue *</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4}
              placeholder={'What happened?\nWhat did you expect to happen?\nAny steps we should try?'} />
            <p className="text-right text-[11px] text-gray-400">{description.length}/2000</p>
          </div>

          {entitled && (
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal — reply within 48h</SelectItem>
                  <SelectItem value="high">⭐ High — Priority Support (4h SLA)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-sm font-semibold">Screenshot <span className="text-gray-400 font-normal">(optional)</span></Label>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
            <div className="flex items-center gap-3">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="preview" className="h-16 w-16 object-cover rounded-lg border" />
              ) : (
                <span className="h-16 w-16 rounded-lg border-2 border-dashed border-gray-200 flex items-center justify-center text-gray-300">
                  <ImageIcon className="w-6 h-6" />
                </span>
              )}
              <div>
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                  <Paperclip className="w-4 h-4 mr-1" /> {file ? 'Change' : 'Attach'} screenshot
                </Button>
                {file && (
                  <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1">
                    {file.name}
                    <button type="button" onClick={() => pickFile(null)} className="text-gray-400 hover:text-red-500"><X className="w-3.5 h-3.5" /></button>
                  </p>
                )}
              </div>
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>

        <DialogFooter className="mt-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button onClick={submit} disabled={submitting || !subject.trim() || !description.trim()}>
            {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Send className="w-4 h-4 mr-1" />}
            Open Ticket
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
