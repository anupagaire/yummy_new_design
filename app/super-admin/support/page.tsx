'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  LifeBuoy, RefreshCw, Send, Paperclip, Clock, Loader2, X, ChevronLeft, ChevronRight, AlertTriangle, CheckCircle2, ExternalLink,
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

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-blue-50 text-blue-700 border-blue-200',
  in_progress: 'bg-amber-50 text-amber-700 border-amber-200',
  resolved: 'bg-green-50 text-green-700 border-green-200',
  closed: 'bg-gray-100 text-gray-600 border-gray-200',
};
const STATUS_ORDER = ['all', 'open', 'in_progress', 'resolved', 'closed'];

function fmtDate(value: string) {
  try { return new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  catch { return value; }
}

export default function SuperAdminSupportPage() {
  const [tickets, setTickets] = useState<TicketDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('open');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [selected, setSelected] = useState<TicketDto | null>(null);

  const loadTickets = useCallback(async (page = 1, status = statusFilter) => {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
      if (status !== 'all') query.set('status', status);
      const res = await apiFetch(`/api/v1/support/tickets/?${query.toString()}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to load tickets');
      }
      const data = await res.json();
      setTickets(data.results ?? []);
      setTotalCount(data.count ?? 0);
      setCurrentPage(page);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => { loadTickets(1); }, [loadTickets]);

  const openDetail = async (ticket: TicketDto) => {
    setSelected(ticket);
    try {
      const res = await apiFetch(`/api/v1/support/tickets/${ticket.id}/`);
      if (res.ok) setSelected(await res.json());
    } catch { /* keep row data */ }
  };

  const refreshSelected = async () => {
    if (!selected) return;
    const res = await apiFetch(`/api/v1/support/tickets/${selected.id}/`);
    if (res.ok) setSelected(await res.json());
    loadTickets(currentPage);
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-primary" /> Support Queue
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Priority tickets first · replies &amp; status changes email the restaurant automatically.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => loadTickets(currentPage)}>
          <RefreshCw className="w-4 h-4 mr-1" /> Refresh
        </Button>
      </div>

      {/* Status filter chips */}
      <div className="flex flex-wrap gap-2">
        {STATUS_ORDER.map((s) => (
          <button key={s} type="button"
            onClick={() => { setStatusFilter(s); loadTickets(1, s); }}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              statusFilter === s ? 'bg-primary text-white border-primary' : 'bg-white text-gray-600 border-gray-200 hover:border-primary/40'
            }`}>
            {s === 'all' ? 'All' : s.replace('_', ' ')}
            {s === 'open' && <span className="ml-1 opacity-70">({tickets.filter(t => t.status === 'open').length})</span>}
          </button>
        ))}
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
      ) : tickets.length === 0 ? (
        <Card><CardContent className="py-14 text-center text-gray-500 text-sm">
          <LifeBuoy className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          No {statusFilter !== 'all' ? statusFilter.replace('_', ' ') : ''} tickets. All clear 🎉
        </CardContent></Card>
      ) : (
        <div className="space-y-2">
          {tickets.map((t) => (
            <button key={t.id} type="button" onClick={() => openDetail(t)} className="w-full text-left">
              <Card className={`hover:border-primary/40 transition-colors cursor-pointer ${t.priority === 'high' ? 'border-amber-200 bg-amber-50/30' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-gray-400">{t.number}</span>
                    {t.priority === 'high' && <Badge className="bg-amber-100 text-amber-800 border-amber-200">⭐ Priority</Badge>}
                    <Badge variant="outline" className={STATUS_STYLES[t.status] || ''}>{t.status_label}</Badge>
                    {t.is_sla_overdue && (
                      <Badge className="bg-red-100 text-red-700 border-red-200">
                        <AlertTriangle className="w-3 h-3 mr-1" /> SLA overdue
                      </Badge>
                    )}
                    <span className="text-xs text-gray-400">{t.category_label}</span>
                    <span className="ml-auto text-xs text-gray-400">{fmtDate(t.created_on)}</span>
                  </div>
                  <p className="font-semibold text-gray-800 mt-2">{t.subject}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                    <span className="font-medium text-gray-600">{t.restaurant_name}</span>
                    <span>by {t.raised_by?.name || t.raised_by?.email || '—'}</span>
                    {t.reply_count > 0 && <span className="flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-green-500" /> {t.reply_count}</span>}
                    {t.sla_escalated && <span className="text-red-500 font-medium">Escalated</span>}
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      )}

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

      {selected && (
        <TicketDetailDialog
          ticket={selected}
          onClose={() => setSelected(null)}
          onUpdated={() => refreshSelected()}
        />
      )}
    </div>
  );
}

function TicketDetailDialog({ ticket, onClose, onUpdated }: {
  ticket: TicketDto;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [replyBody, setReplyBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [busyStatus, setBusyStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const replies = ticket.replies ?? [];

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
      onUpdated();
    } catch (err: any) {
      setError(err?.message || 'Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !sending && !busyStatus) onClose(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <DialogTitle className="text-base">{ticket.subject}</DialogTitle>
            {ticket.priority === 'high' && <Badge className="bg-amber-100 text-amber-800 border-amber-200">⭐ Priority</Badge>}
            <Badge variant="outline" className={STATUS_STYLES[ticket.status] || ''}>{ticket.status_label}</Badge>
            {ticket.is_sla_overdue && <Badge className="bg-red-100 text-red-700 border-red-200">SLA overdue</Badge>}
          </div>
          <DialogDescription>
            {ticket.number} · {ticket.restaurant_name} · {ticket.category_label} · opened {fmtDate(ticket.created_on)}
            {ticket.sla_due_at && <> · SLA due {fmtDate(ticket.sla_due_at)}</>}
          </DialogDescription>
        </DialogHeader>

        {/* Status quick actions */}
        <div className="flex flex-wrap items-center gap-2 border-b pb-3">
          <span className="text-xs font-medium text-gray-500 mr-1">Status:</span>
          {['open', 'in_progress', 'resolved', 'closed'].map((s) => (
            <Button key={s} size="sm" variant={ticket.status === s ? 'default' : 'outline'}
              disabled={busyStatus !== null}
              onClick={() => changeStatus(s)}>
              {busyStatus === s ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
              {s.replace('_', ' ')}
            </Button>
          ))}
          <span className="text-xs text-gray-400 ml-auto">Restaurant is emailed on status change</span>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          <div className="rounded-xl border border-gray-200 p-4">
            <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
              <span className="font-semibold text-gray-600">
                {ticket.raised_by?.name || ticket.raised_by?.email || 'Restaurant user'}
                <span className="text-gray-400 font-normal"> · {ticket.restaurant_name}</span>
              </span>
              <span>{fmtDate(ticket.created_on)}</span>
            </div>
            <p className="text-sm text-gray-700 whitespace-pre-line">{ticket.description}</p>
            {ticket.attachments.length > 0 && (
              <div className="flex gap-2 mt-3 flex-wrap">
                {ticket.attachments.map((a) => a.url && (
                  <a key={a.id} href={a.url} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.url} alt="attachment" className="h-24 w-24 object-cover rounded-lg border" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {replies.map((r) => (
            <div key={r.id} className={`rounded-xl border p-4 ${r.is_staff_reply ? 'border-primary/20 bg-primary/[0.03]' : 'border-gray-200 bg-gray-50/50'}`}>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-gray-600">
                  {r.is_staff_reply ? '🛟 Support Team' : (r.author?.name || r.author?.email || 'Restaurant')}
                </span>
                <span className="text-gray-400">{fmtDate(r.created_on)}</span>
              </div>
              {r.body && <p className="text-sm text-gray-700 whitespace-pre-line">{r.body}</p>}
              {r.attachments.length > 0 && (
                <div className="flex gap-2 mt-3 flex-wrap">
                  {r.attachments.map((a) => a.url && (
                    <a key={a.id} href={a.url} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={a.url} alt="reply attachment" className="h-20 w-20 object-cover rounded-lg border" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="border-t pt-3 mt-3">
          <Textarea value={replyBody} onChange={(e) => setReplyBody(e.target.value)} rows={2}
            placeholder="Reply to the restaurant… (they'll get an email)" />
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <Button type="button" variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
                <Paperclip className="w-4 h-4 mr-1" /> {file ? file.name : 'Attach'}
                {file && <X className="w-3.5 h-3.5 ml-1" onClick={(e) => { e.stopPropagation(); setFile(null); }} />}
              </Button>
              {file && <ExternalLink className="hidden" />}
            </div>
            <Button size="sm" onClick={sendReply} disabled={sending || (!replyBody.trim() && !file)}>
              {sending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Send className="w-4 h-4 mr-1" />} Send reply
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
