'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNotifications } from '@/context/NotificationContext';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { apiFetch } from '@/lib/api';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  ADMIN_SUPPORT_TYPES, Avatar, PriorityBadge, SlaChip, StatusBadge,
  StatCard, isSupportNotification, relTime,
} from '@/components/support/support-ui';
import TicketThreadDialog from '@/components/support/ticket-thread';
import {
  LifeBuoy, RefreshCw, ChevronLeft, ChevronRight,
  Search, MessagesSquare, AlertTriangle, BellRing, Inbox, CheckCircle2, Hourglass, CircleDashed,
} from 'lucide-react';

const PAGE_SIZE = 25;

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
  sla_escalated: boolean; reply_count: number; attachments: AttachmentDto[];
  created_on: string; updated_on: string; replies?: ReplyDto[];
}

const TABS = [
  { key: 'open', label: 'Open', icon: CircleDashed },
  { key: 'in_progress', label: 'In progress', icon: Hourglass },
  { key: 'resolved', label: 'Resolved', icon: CheckCircle2 },
  { key: 'closed', label: 'Closed', icon: Inbox },
];

function QueueInner() {
  const searchParams = useSearchParams();
  const focusId = searchParams.get('focus');
  const { notifications, markReadByType } = useNotifications();
  const realtime = useRealtimeStream();
  const sseConnected = realtime?.connected === true;

  const [tickets, setTickets] = useState<TicketDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('open');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [livePing, setLivePing] = useState(false);
  const [justArrived, setJustArrived] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selected, setSelected] = useState<TicketDto | null>(null);
  const openedFocusRef = useRef(false);
  // Id of the currently-open thread drawer — lets SSE-triggered refetches
  // refresh the open conversation, not just the list behind it.
  const detailIdRef = useRef<number | null>(null);

  const buildQuery = useCallback((status: string, cat: string, page: number) => {
    const q = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
    if (status !== 'all' && status !== 'overdue') q.set('status', status);
    if (status === 'overdue') q.set('overdue', '1');
    if (cat !== 'all') q.set('category', cat);
    return `/api/v1/support/tickets/?${q.toString()}`;
  }, []);

  const loadTickets = useCallback(async (
    page = 1, status = tab, cat = categoryFilter, silent = false,
    refetchOpenDetail = false,
  ) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(buildQuery(status, cat, page));
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to load tickets');
      }
      const data = await res.json();
      setTickets(data.results ?? []);
      setTotalCount(data.count ?? 0);
      setCurrentPage(page);
      // A live refetch (SSE/poll) refreshes the open thread drawer too, with a
      // full detail fetch (replies/status_events) — never with list rows.
      if (refetchOpenDetail && detailIdRef.current != null) {
        const dres = await apiFetch(`/api/v1/support/tickets/${detailIdRef.current}/`);
        if (dres.ok) setSelected(await dres.json());
      }
    } catch (err: any) {
      if (!silent) setError(err?.message || 'Something went wrong.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [buildQuery, tab, categoryFilter]);

  // Queue stats: status counts + SLA breaches + escalations.
  const loadCounts = useCallback(async () => {
    const next: Record<string, number> = {};
    try {
      const entries = await Promise.all([
        ...TABS.map(async (t) => {
          const res = await apiFetch(buildQuery(t.key, 'all', 1));
          return { key: t.key, count: res.ok ? (await res.json()).count ?? 0 : 0 };
        }),
        (async () => {
          const res = await apiFetch(buildQuery('overdue', 'all', 1));
          return { key: 'overdue', count: res.ok ? (await res.json()).count ?? 0 : 0 };
        })(),
        (async () => {
          const q = new URLSearchParams({ page: '1', page_size: '1', escalated: '1' });
          const res = await apiFetch(`/api/v1/support/tickets/?${q.toString()}`);
          return { key: 'escalated', count: res.ok ? (await res.json()).count ?? 0 : 0 };
        })(),
      ]);
      for (const e of entries) next[e.key] = e.count;
    } catch { /* stats decorative */ }
    setCounts(next);
  }, [buildQuery]);

  useEffect(() => { loadTickets(1); }, [loadTickets]);
  useEffect(() => { loadCounts(); }, [loadCounts]);

  const refreshAll = useCallback((silent = true, focus = false) => {
    loadCounts();
    // `focus` additionally refetches the open thread drawer so new messages,
    // status pills and SLA changes land in realtime while the user is
    // reading the conversation (loadTickets refetches via retrieve endpoint).
    loadTickets(currentPage, tab, categoryFilter, silent, focus);
  }, [loadTickets, loadCounts, currentPage, tab, categoryFilter]);

  // Live SSE refresh (bell + toast handled by NotificationProvider).
  useEffect(() => {
    if (!realtime) return;
    return realtime.subscribe<any>('notification', (ev) => {
      const type = ev?.notification_type || ev?.type || '';
      if (isSupportNotification(type)) {
        setLivePing(true);
        refreshAll(true, true);
        const ticketId = Number(ev?.data?.ticket_id);
        if (Number.isFinite(ticketId) && type !== 'support_ticket_activity') {
          setJustArrived(ticketId);
          window.setTimeout(() => setJustArrived(null), 5000);
        }
        window.setTimeout(() => setLivePing(false), 3000);
      }
    });
  }, [realtime, refreshAll]);

  // Fallback poll: faster when SSE is down.
  useEffect(() => {
    const intervalMs = sseConnected ? 30_000 : 10_000;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshAll(true, true);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [sseConnected, refreshAll]);

  const unreadByTicket = useMemo(() => {
    const map = new Map<number, number>();
    for (const n of notifications) {
      if (!n.is_read && ADMIN_SUPPORT_TYPES.includes(n.notification_type)) {
        const ticketId = Number(n.data?.ticket_id);
        if (Number.isFinite(ticketId)) map.set(ticketId, (map.get(ticketId) || 0) + 1);
      }
    }
    return map;
  }, [notifications]);

  const openDetail = async (ticket: TicketDto) => {
    detailIdRef.current = ticket.id;
    setSelected(ticket);
    try {
      const res = await apiFetch(`/api/v1/support/tickets/${ticket.id}/`);
      if (res.ok) setSelected(await res.json());
    } catch { /* keep row data */ }
    markReadByType(ADMIN_SUPPORT_TYPES);
    refreshAll(true);
  };

  const refreshDetail = () => refreshAll(true, true);

  useEffect(() => {
    if (focusId && !openedFocusRef.current && !loading && tickets.length) {
      const match = tickets.find((t) => String(t.id) === String(focusId));
      if (match) { openDetail(match); openedFocusRef.current = true; }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, tickets, loading]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const overdueTotal = counts.overdue ?? 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter((t) =>
      t.subject.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.restaurant_name.toLowerCase().includes(q) ||
      t.number.includes(q),
    );
  }, [tickets, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-violet-500/20">
              <LifeBuoy className="w-5 h-5" />
            </span>
            Support Queue
          </h1>
          <p className="text-sm text-gray-500 mt-1.5">
            Priority tickets first · live updates · replies &amp; status changes email the restaurant.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ConnectionDot connected={sseConnected} ping={livePing} />
          <Button variant="outline" size="sm" onClick={() => refreshAll(false)}>
            <RefreshCw className="w-4 h-4 mr-1" /> Refresh
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard icon={<Inbox className="w-5 h-5" />} label="Open" value={counts.open ?? '–'} onClick={() => setTab('open')} />
        <StatCard icon={<Hourglass className="w-5 h-5" />} label="In progress" value={counts.in_progress ?? '–'} onClick={() => setTab('in_progress')} />
        <StatCard icon={<CheckCircle2 className="w-5 h-5" />} label="Resolved" value={counts.resolved ?? '–'} tone="bg-emerald-50/60 border-emerald-100 text-emerald-700" onClick={() => setTab('resolved')} />
        <StatCard icon={<AlertTriangle className="w-5 h-5" />} label="SLA breached" value={overdueTotal} tone={overdueTotal > 0 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-white border-gray-200 text-gray-500'} onClick={() => setTab('overdue')} />
        <StatCard icon={<BellRing className="w-5 h-5" />} label="Escalated" value={counts.escalated ?? '–'} />
      </div>

      {/* SLA banner */}
      {overdueTotal > 0 && (
        <div className="rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 to-orange-50 px-4 py-3 flex items-center gap-3 text-sm text-red-700">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>
            <strong>{overdueTotal} priority ticket{overdueTotal > 1 ? 's' : ''} past the 4h response SLA.</strong>{' '}
            <button type="button" className="underline font-semibold hover:text-red-800" onClick={() => setTab('overdue')}>Review now →</button>
          </span>
        </div>
      )}

      {/* Tabs + filters */}
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.key} type="button"
              onClick={() => { setTab(t.key); setCurrentPage(1); }}
              className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors inline-flex items-center gap-1.5 ${
                tab === t.key ? 'bg-[#1A0D06] text-white border-[#1A0D06] shadow-sm' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
              }`}>
              <Icon className="w-3.5 h-3.5" /> {t.label}
              <span className={`ml-0.5 ${tab === t.key ? 'text-white/70' : 'text-gray-400'}`}>{counts[t.key] ?? '–'}</span>
            </button>
          );
        })}
        {overdueTotal > 0 && (
          <button type="button" onClick={() => { setTab('overdue'); setCurrentPage(1); }}
            className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors inline-flex items-center gap-1.5 ${
              tab === 'overdue' ? 'bg-red-600 text-white border-red-600 shadow-sm' : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
            }`}>
            <AlertTriangle className="w-3.5 h-3.5" /> SLA overdue
            <span className="opacity-75">{overdueTotal}</span>
          </button>
        )}

        <div className="flex items-center gap-2 ml-auto">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search restaurant, subject…" className="pl-9 h-9 w-52 md:w-64" />
          </div>
          <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v); setCurrentPage(1); }}>
            <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All topics</SelectItem>
              <SelectItem value="billing">Billing / Payment</SelectItem>
              <SelectItem value="account">Account & Access</SelectItem>
              <SelectItem value="feature">Feature Request</SelectItem>
              <SelectItem value="bug">Bug</SelectItem>
              <SelectItem value="qr_menu">QR Menu / Website</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading && tickets.length === 0 ? (
        <div className="space-y-3">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}</div>
      ) : filtered.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center justify-center py-16 text-center px-6">
            <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-violet-100 to-indigo-100 flex items-center justify-center mb-4">
              <Inbox className="w-8 h-8 text-violet-600" />
            </div>
            <p className="font-semibold text-gray-700">Queue is clear 🎉</p>
            <p className="text-sm text-gray-500 mt-1 max-w-sm">
              {tab === 'overdue' ? 'No SLA breaches right now — great job.' : 'No tickets in this view. New tickets from restaurants appear here live.'}
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((t) => {
            const unread = unreadByTicket.get(t.id) || 0;
            const isNew = justArrived === t.id;
            return (
              <button key={t.id} type="button" onClick={() => openDetail(t)} className="w-full text-left group">
                <Card className={`rounded-2xl transition-all hover:shadow-md ${t.priority === 'high' ? 'border-amber-200' : 'hover:border-violet-400/50'}
                  ${unread ? 'border-violet-300 ring-1 ring-violet-200/70 bg-violet-50/30' : ''}
                  ${isNew ? 'ring-2 ring-cyan-400 bg-cyan-50/60 animate-[pulse_1.5s_ease-in-out_2]' : ''}`}>
                  <div className="p-4">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={t.restaurant_name} className="h-8 w-8 text-[10px] rounded-lg" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800 leading-tight truncate">{t.restaurant_name}</p>
                        <p className="text-[10px] text-gray-400 font-mono">{t.number} · {t.category_label}</p>
                      </div>
                      <span className="flex items-center gap-1.5 ml-auto flex-wrap justify-end">
                        <PriorityBadge priority={t.priority} small />
                        <SlaChip dueAt={t.sla_due_at} overdue={t.is_sla_overdue} />
                        <StatusBadge status={t.status} label={t.status_label} />
                        {unread > 0 && <span className="h-2 w-2 rounded-full bg-violet-500 animate-pulse" title={`${unread} new update(s)`} />}
                      </span>
                    </div>

                    <p className="font-semibold text-gray-800 mt-2.5 group-hover:text-violet-700 transition-colors">{t.subject}</p>
                    <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">{t.description}</p>

                    <div className="flex items-center gap-3 mt-2.5 text-[11px] text-gray-400">
                      <span className="inline-flex items-center gap-1">
                        <MessagesSquare className="w-3 h-3 text-violet-400" /> {t.reply_count} message{t.reply_count !== 1 ? 's' : ''}
                      </span>
                      <span>by {t.raised_by?.name || t.raised_by?.email || '—'}</span>
                      <span>{relTime(t.updated_on || t.created_on)}</span>
                      {t.sla_escalated && <span className="text-red-500 font-semibold">Escalated</span>}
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

      {selected && (
        <TicketThreadDialog
          ticket={selected}
          admin
          onClose={() => { detailIdRef.current = null; setSelected(null); }}
          onUpdated={refreshDetail}
        />
      )}
    </div>
  );
}

export default function SuperAdminSupportPage() {
  return (
    <Suspense fallback={<div className="p-6 space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-28 w-full rounded-2xl" /><Skeleton className="h-28 w-full rounded-2xl" /></div>}>
      <QueueInner />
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
