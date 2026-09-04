'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
  LifeBuoy, Plus, RefreshCw, Send, Paperclip, Clock, CheckCircle2, Loader2, X, ChevronLeft, ChevronRight,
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
  statuses: { value: string; label: string }[];
  priority_support_entitled: boolean;
  sla_hours: number;
}

function fmtDate(value: string) {
  try { return new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); }
  catch { return value; }
}

const STATUS_STYLES: Record<string, string> = {
  open: 'bg-blue-50 text-blue-700 border-blue-200',
  in_progress: 'bg-amber-50 text-amber-700 border-amber-200',
  resolved: 'bg-green-50 text-green-700 border-green-200',
  closed: 'bg-gray-100 text-gray-600 border-gray-200',
};

export default function RestaurantSupportPage() {
  const { profile } = useAuth();
  const [tickets, setTickets] = useState<TicketDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState<MetaDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [detail, setDetail] = useState<TicketDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadTickets = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/v1/support/tickets/?page=${page}&page_size=${PAGE_SIZE}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'Failed to load support tickets');
      }
      const data = await res.json();
      setTickets(data.results ?? []);
      setTotalCount(data.count ?? 0);
      setCurrentPage(page);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong loading tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMeta = useCallback(async () => {
    try {
      const res = await apiFetch('/api/v1/support/tickets/meta/');
      if (res.ok) setMeta(await res.json());
    } catch { /* meta is non-critical */ }
  }, []);

  useEffect(() => { loadTickets(1); loadMeta(); }, [loadTickets, loadMeta]);

  const openDetail = async (ticket: TicketDto) => {
    setDetailLoading(true);
    setDetail(ticket);
    try {
      const res = await apiFetch(`/api/v1/support/tickets/${ticket.id}/`);
      if (res.ok) setDetail(await res.json());
    } catch { /* keep the list row data */ }
    finally { setDetailLoading(false); }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1A0D06] flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-primary" /> Support
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Get help from our team — replies land in your email and here.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => loadTickets(currentPage)}>
            <RefreshCw className="w-4 h-4 mr-1" /> Refresh
          </Button>
          <Button size="sm" onClick={() => setIsCreateOpen(true)}>
            <Plus className="w-4 h-4 mr-1" /> New Ticket
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {loading && tickets.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
        </div>
      ) : tickets.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <LifeBuoy className="w-10 h-10 text-gray-300 mb-3" />
            <p className="font-semibold text-gray-700">No support tickets yet</p>
            <p className="text-sm text-gray-500 mt-1 mb-4">Need help with billing, a bug, or a feature? Open a ticket.</p>
            <Button onClick={() => setIsCreateOpen(true)}><Plus className="w-4 h-4 mr-1" /> Open a ticket</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {tickets.map((t) => (
            <button key={t.id} type="button" onClick={() => openDetail(t)} className="w-full text-left">
              <Card className="hover:border-primary/40 transition-colors cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-gray-400">{t.number}</span>
                    {t.priority === 'high' && (
                      <Badge className="bg-amber-100 text-amber-800 border-amber-200">⭐ Priority</Badge>
                    )}
                    <Badge variant="outline" className={STATUS_STYLES[t.status] || ''}>{t.status_label}</Badge>
                    {t.is_sla_overdue && (
                      <Badge className="bg-red-100 text-red-700 border-red-200">
                        <Clock className="w-3 h-3 mr-1" /> SLA overdue
                      </Badge>
                    )}
                    <span className="ml-auto text-xs text-gray-400">{fmtDate(t.created_on)}</span>
                  </div>
                  <p className="font-semibold text-gray-800 mt-2">{t.subject}</p>
                  <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">{t.description}</p>
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-400">
                    <span>{t.category_label}</span>
                    <span className="flex items-center gap-1">
                      {t.reply_count > 0 ? <><CheckCircle2 className="w-3.5 h-3.5 text-green-500" /> {t.reply_count} reply{t.reply_count > 1 ? 's' : ''}</> : 'No replies yet'}
                    </span>
                    {t.attachments.length > 0 && <span className="flex items-center gap-1"><Paperclip className="w-3 h-3" /> {t.attachments.length}</span>}
                  </div>
                </CardContent>
              </Card>
            </button>
          ))}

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

      {isCreateOpen && profile && (
        <CreateTicketDialog
          meta={meta}
          onClose={() => setIsCreateOpen(false)}
          onCreated={() => { setIsCreateOpen(false); loadTickets(1); }}
        />
      )}

      {detail && (
        <TicketDetailDialog
          ticket={detail}
          loading={detailLoading}
          onClose={() => setDetail(null)}
          onUpdated={(updated) => { setDetail(updated); loadTickets(currentPage); }}
        />
      )}
    </div>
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const entitled = !!meta?.priority_support_entitled;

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
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Open a Support Ticket</DialogTitle>
          <DialogDescription>
            Our team usually replies within 48 hours{entitled ? ' (4 hours for Priority Support)' : ''}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Topic *</Label>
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
            <Label>Subject *</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Short summary of the issue" maxLength={200} />
          </div>

          <div className="space-y-1.5">
            <Label>Describe the issue *</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} placeholder="What happened? What did you expect?" />
          </div>

          {entitled && (
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">⭐ High — Priority Support (4h SLA)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-400">High priority is included with your Yearly (Priority Support) plan.</p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Screenshot (optional)</Label>
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Paperclip className="w-4 h-4 mr-1" /> {file ? 'Change screenshot' : 'Attach screenshot'}
              </Button>
              {file && (
                <>
                  <span className="text-xs text-gray-500 truncate max-w-[200px]">{file.name}</span>
                  <button type="button" onClick={() => setFile(null)} className="text-gray-400 hover:text-red-500">
                    <X className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button onClick={submit} disabled={submitting}>
            {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Send className="w-4 h-4 mr-1" />}
            Open Ticket
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Ticket detail (thread) dialog ────────────────────────────────────────────

function TicketDetailDialog({ ticket, loading, onClose, onUpdated }: {
  ticket: TicketDto;
  loading: boolean;
  onClose: () => void;
  onUpdated: (t: TicketDto) => void;
}) {
  const [replyBody, setReplyBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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
      const refreshed = await apiFetch(`/api/v1/support/tickets/${ticket.id}/`);
      if (refreshed.ok) onUpdated(await refreshed.json());
    } catch (err: any) {
      setError(err?.message || 'Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  const replies = ticket.replies ?? [];
  const open = ticket.status === 'open' || ticket.status === 'in_progress';

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !sending) onClose(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <div className="flex items-center gap-2 pr-8">
            <DialogTitle className="text-base">{ticket.subject}</DialogTitle>
            {ticket.priority === 'high' && <Badge className="bg-amber-100 text-amber-800 border-amber-200 shrink-0">⭐ Priority</Badge>}
          </div>
          <DialogDescription>
            {ticket.number} · {ticket.restaurant_name} · opened {fmtDate(ticket.created_on)}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {loading ? (
            <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>
          ) : (
            <>
              {/* Original request */}
              <div className="rounded-xl border border-gray-200 p-4">
                <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
                  <span className="font-semibold text-gray-600">{ticket.raised_by?.name || ticket.raised_by?.email || 'You'}</span>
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

              {/* Replies */}
              {replies.map((r) => (
                <div key={r.id} className={`rounded-xl border p-4 ${r.is_staff_reply ? 'border-primary/20 bg-primary/[0.03]' : 'border-gray-200 bg-gray-50/50'}`}>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-gray-600">
                      {r.is_staff_reply ? '🛟 Support Team' : (r.author?.name || r.author?.email || 'You')}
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
            </>
          )}
        </div>

        {/* Reply box */}
        <div className="border-t pt-3 mt-3">
          {error && <p className="text-sm text-red-600 mb-2">{error}</p>}
          <Textarea value={replyBody} onChange={(e) => setReplyBody(e.target.value)} rows={2} placeholder={open ? 'Write a reply…' : 'This ticket is closed — replying reopens it.'} />
          <div className="flex items-center justify-between mt-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <Button type="button" variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
              <Paperclip className="w-4 h-4 mr-1" /> {file ? file.name : 'Attach'}
              {file && <X className="w-3.5 h-3.5 ml-1" onClick={(e) => { e.stopPropagation(); setFile(null); }} />}
            </Button>
            <Button size="sm" onClick={sendReply} disabled={sending || (!replyBody.trim() && !file)}>
              {sending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Send className="w-4 h-4 mr-1" />} Send
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
