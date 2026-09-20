'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Clock, CheckCircle2, XCircle, RefreshCw,
  ChevronDown, ChevronUp, CreditCard, Wallet, TrendingUp,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton'

const API = process.env.NEXT_PUBLIC_API_URL ?? '';

function token() {
  return typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token()}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail ?? data?.message ?? 'Failed');
  return data as T;
}

interface PaymentRecord {
  id: number;
  plan: number;
  plan_detail: { id: number; name: string; price: string; duration_days: number };
  promo_code: number | null;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';
  amount: string;
  discount_amount: string;
  final_amount: string;
  transaction_reference: string;
  payment_note: string;
  proof_image_url: string | null;
  uploaded_at: string | null;
  verified_at: string | null;
  admin_notes: string;
  created_on: string;
  /** The subscription this payment produced, once approved. */
  subscription?: SubscriptionInfo | null;
}

/** The dates the plan an approved payment produced actually runs for. */
interface SubscriptionInfo {
  id: number;
  status: string;
  plan_name: string;
  start_date: string;
  end_date: string | null;
}

/** Server-side totals — the record list is paginated, so it cannot be summed here. */
interface PaymentSummary {
  total_requests: number;
  approved_count: number;
  total_paid: string;
}

const STATUS_CFG = {
  pending:   { bg: '#fef3e2', color: '#b45309', icon: <Clock size={11} />,        label: 'Pending'   },
  approved:  { bg: '#f0faf4', color: '#16a34a', icon: <CheckCircle2 size={11} />, label: 'Approved'  },
  rejected:  { bg: '#fef2f2', color: '#dc2626', icon: <XCircle size={11} />,      label: 'Rejected'  },
  expired:   { bg: '#f3f4f6', color: '#6b7280', icon: <XCircle size={11} />,      label: 'Expired'   },
  cancelled: { bg: '#f3f4f6', color: '#6b7280', icon: <XCircle size={11} />,      label: 'Cancelled' },
};

function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-NP', { year: 'numeric', month: 'short', day: 'numeric' });
}

function fmtMoney(v: string) {
  const n = parseFloat(v);
  return isNaN(n) ? '—' : `Rs. ${n.toLocaleString()}`;
}

function durationLabel(days: number) {
  if (days <= 31) return '1 Month';
  if (days <= 93) return '3 Months';
  if (days <= 186) return '6 Months';
  if (days <= 370) return '1 Year';
  return `${days} Days`;
}

/**
 * True when a paid plan hasn't started yet: upgrading or renewing early queues
 * the new plan after the current one, so no paid time is ever lost.
 */
function isQueued(sub?: SubscriptionInfo | null) {
  return !!sub && new Date(sub.start_date).getTime() > Date.now();
}

function coverageRange(sub: SubscriptionInfo) {
  return `${fmtDate(sub.start_date)} → ${sub.end_date ? fmtDate(sub.end_date) : 'Unlimited'}`;
}

// Mobile Card Component
function PaymentMobileCard({ record }: { record: PaymentRecord }) {
  const [expanded, setExpanded] = useState(false);
  const s = STATUS_CFG[record.status] ?? STATUS_CFG.pending;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm text-gray-700">#{record.id}</span>
            <span className="text-xs text-gray-400">{fmtDate(record.created_on)}</span>
          </div>
          <h3 className="font-semibold text-sm text-gray-800 mt-0.5 truncate">
            {record.plan_detail?.name ?? `Plan #${record.plan}`}
          </h3>
          {record.plan_detail && (
            <p className="text-xs text-gray-500">{durationLabel(record.plan_detail.duration_days)}</p>
          )}
        </div>
        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ml-2"
          style={{ background: s.bg, color: s.color }}>
          {s.icon} {s.label}
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
        <div>
          <span className="text-xs text-gray-500">Amount:</span>
          <span className="ml-1 font-bold text-sm text-[#513012]">{fmtMoney(record.final_amount)}</span>
          {parseFloat(record.discount_amount || '0') > 0 && (
            <span className="ml-1 text-xs text-green-600">(-{fmtMoney(record.discount_amount)})</span>
          )}
        </div>
        <span className="text-[10px] text-gray-400">
          {record.verified_at ? `✓ ${fmtDate(record.verified_at)}` : '⏳ Pending'}
        </span>
      </div>

      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-center gap-1 text-[10px] text-gray-400 hover:text-gray-600 transition py-1.5 border-t border-gray-100 mt-1.5"
      >
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        {expanded ? 'Hide Details' : 'Show Details'}
      </button>

      {expanded && (
        <div className="mt-2 pt-2 border-t border-gray-100 space-y-1.5 text-xs">
          {record.subscription && (
            <div className="flex justify-between items-start gap-2">
              <span className="text-gray-500 shrink-0">Coverage</span>
              <span className="text-gray-600 text-right">
                {coverageRange(record.subscription)}
                {isQueued(record.subscription) && (
                  <span className="block text-[10px]" style={{ color: '#b45309' }}>
                    Queued — starts when your current plan ends, so no paid time is lost.
                  </span>
                )}
              </span>
            </div>
          )}
          <div className="flex justify-between items-start gap-2">
            <span className="text-gray-500 shrink-0">TXN Reference</span>
            <span className="font-mono text-gray-600 break-all text-right">{record.transaction_reference || '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Uploaded</span>
            <span className="text-gray-600">{fmtDate(record.uploaded_at)}</span>
          </div>
          <div className="flex justify-between items-start gap-2">
            <span className="text-gray-500 shrink-0">Note</span>
            <span className="text-gray-600 text-right break-all">{record.payment_note || '—'}</span>
          </div>
          {record.admin_notes && (
            <div className="flex justify-between items-start gap-2 pt-1">
              <span className="text-gray-500 shrink-0">Admin Note</span>
              <span className="text-[10px] font-medium px-2 py-1 rounded-lg text-right"
                style={{ background: record.status === 'rejected' ? '#fef2f2' : '#f0faf4',
                  color: record.status === 'rejected' ? '#dc2626' : '#16a34a' }}>
                "{record.admin_notes}"
              </span>
            </div>
          )}
          {record.proof_image_url && (
            <div className="flex justify-between">
              <span className="text-gray-500">Proof</span>
              <a href={record.proof_image_url} target="_blank" rel="noopener noreferrer"
                className="text-xs font-semibold underline" style={{ color: '#1d4ed8' }}>
                View Screenshot
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PaymentRow({ record }: { record: PaymentRecord }) {
  const [expanded, setExpanded] = useState(false);
  const s = STATUS_CFG[record.status] ?? STATUS_CFG.pending;

  return (
    <>
      <tr className="border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors"
        onClick={() => setExpanded(p => !p)}>
        <td className="py-4 px-4">
          <p className="font-mono text-sm font-bold text-gray-700">#{record.id}</p>
          <p className="text-xs text-gray-500">{fmtDate(record.created_on)}</p>
        </td>
        <td className="py-4 px-4">
          <p className="font-semibold text-sm text-gray-800">{record.plan_detail?.name ?? `Plan #${record.plan}`}</p>
          <p className="text-xs text-gray-500">{record.plan_detail ? durationLabel(record.plan_detail.duration_days) : '—'}</p>
        </td>
        <td className="py-4 px-4">
          <p className="font-bold text-sm" style={{ color: '#513012' }}>{fmtMoney(record.final_amount)}</p>
          {parseFloat(record.discount_amount || '0') > 0 && (
            <p className="text-xs text-green-600">-{fmtMoney(record.discount_amount)} discount</p>
          )}
        </td>
        <td className="py-4 px-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
            style={{ background: s.bg, color: s.color }}>
            {s.icon} {s.label}
          </span>
        </td>
        <td className="py-4 px-4 text-xs text-gray-500">
          {record.verified_at ? fmtDate(record.verified_at) : '—'}
        </td>
        <td className="py-4 px-4">
          {expanded ? <ChevronUp size={14} className="text-gray-500" /> : <ChevronDown size={14} className="text-gray-500" />}
        </td>
      </tr>

      {expanded && (
        <tr style={{ background: '#fafaf9' }}>
          <td colSpan={6} className="px-6 py-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">TXN Reference</p>
                <p className="font-mono text-xs text-gray-600 break-all">{record.transaction_reference || '—'}</p>
              </div>
              {record.subscription && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Coverage</p>
                  <p className="text-xs text-gray-600">{coverageRange(record.subscription)}</p>
                  {isQueued(record.subscription) && (
                    <p className="text-[10px] mt-0.5" style={{ color: '#b45309' }}>
                      Queued — starts when your current plan ends, so no paid time is lost.
                    </p>
                  )}
                </div>
              )}
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Uploaded At</p>
                <p className="text-xs text-gray-600">{fmtDate(record.uploaded_at)}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Note</p>
                <p className="text-xs text-gray-600">{record.payment_note || '—'}</p>
              </div>
              {record.admin_notes && (
                <div className="col-span-2 sm:col-span-3">
                  <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Admin Note</p>
                  <p className="text-xs font-medium px-3 py-2 rounded-lg"
                    style={{ background: record.status === 'rejected' ? '#fef2f2' : '#f0faf4',
                      color: record.status === 'rejected' ? '#dc2626' : '#16a34a' }}>
                    "{record.admin_notes}"
                  </p>
                </div>
              )}
              {record.proof_image_url && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Proof</p>
                  <a href={record.proof_image_url} target="_blank" rel="noopener noreferrer"
                    className="text-xs font-semibold underline" style={{ color: '#1d4ed8' }}>
                    View Screenshot
                  </a>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function PaymentHistoryPage() {
  const [records,    setRecords]    = useState<PaymentRecord[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [page,       setPage]       = useState(1);
  const [total,      setTotal]      = useState(0);
  const [summary,    setSummary]    = useState<PaymentSummary | null>(null);
  const PAGE_SIZE = 10;

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    try {
      // Totals come from their own endpoint: the list is paginated, so summing
      // the loaded page would understate what the restaurant has actually paid.
      const [data, totals] = await Promise.all([
        get<{ count: number; results: PaymentRecord[] }>(
          `/api/v1/subscription/payments/status/?page=${page}&page_size=${PAGE_SIZE}&ordering=-created_on`,
        ),
        get<PaymentSummary>('/api/v1/subscription/payments/summary/'),
      ]);
      setRecords(data.results ?? []);
      setTotal(data.count ?? 0);
      setSummary(totals);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load payment history.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const totalPaid = parseFloat(summary?.total_paid ?? '0');
  const approvedCount = summary?.approved_count ?? 0;

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 md:py-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 mb-4 sm:mb-6">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
            <CreditCard className="w-5 h-5 sm:w-6 sm:h-6" /> Payment History
          </h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">All your subscription payment requests</p>
        </div>
        <button onClick={() => load(true)} disabled={refreshing}
          className="flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors text-xs sm:text-sm">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} style={{ color: '#513012' }} />
          <span className="hidden xs:inline">Refresh</span>
        </button>
      </div>

      {/* Summary Cards */}
      {loading ? (
        <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-gray-100 shadow-sm text-center">
              <Skeleton className="h-2 sm:h-3 w-16 sm:w-24 mx-auto bg-gray-200" />
              <Skeleton className="h-5 sm:h-7 w-14 sm:w-20 mx-auto mt-1 bg-gray-200" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-6">
          {[
            { label: 'Total Requests', value: summary?.total_requests ?? total, color: '#513012', icon: <CreditCard className="w-3 h-3 sm:w-4 sm:h-4" /> },
            { label: 'Approved', value: approvedCount, color: '#16a34a', icon: <CheckCircle2 className="w-3 h-3 sm:w-4 sm:h-4" /> },
            { label: 'Total Paid', value: `Rs. ${totalPaid.toLocaleString()}`, color: '#7e22ce', icon: <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" /> },
          ].map(({ label, value, color, icon }) => (
            <div key={label} className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-gray-100 shadow-sm text-center hover:shadow-md transition-shadow">
              <div className="flex items-center justify-center gap-1 sm:gap-1.5 mb-0.5">
                <span style={{ color }}>{icon}</span>
                <p className="text-[9px] sm:text-xs text-gray-500">{label}</p>
              </div>
              <p className="text-base sm:text-lg md:text-xl font-bold" style={{ color }}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="p-3 sm:p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs sm:text-sm mb-4 sm:mb-6">{error}</div>
      )}

      {/* Table / Cards */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-gray-100">
          <h2 className="font-semibold text-sm sm:text-base text-gray-800 flex items-center gap-2">
            <Wallet className="w-4 h-4 sm:w-5 sm:h-5 text-[#513012]" />
            All Payments
            <span className="text-xs sm:text-sm font-normal text-gray-500 ml-1 sm:ml-2">({total})</span>
          </h2>
        </div>

        {loading ? (
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
                  {['ID / Date', 'Plan', 'Amount', 'Status', 'Verified On', ''].map((h, i) => (
                    <th key={i} className="py-3 px-4 text-left">
                      <Skeleton className="h-3 w-16 sm:w-20 bg-gray-200" />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-12 sm:w-16 bg-gray-200" />
                      <Skeleton className="h-3 w-16 sm:w-20 mt-1 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-24 sm:w-32 bg-gray-200" />
                      <Skeleton className="h-3 w-12 sm:w-16 mt-1 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-16 sm:w-20 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-6 w-16 sm:w-20 bg-gray-200 rounded-full" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-3 w-20 sm:w-24 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-4 sm:w-5 bg-gray-200" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-12 sm:py-16 text-gray-500">
            <CreditCard className="w-10 h-10 sm:w-12 sm:h-12 mx-auto mb-3 opacity-20" />
            <p className="font-medium text-sm">No payment history yet</p>
            <p className="text-xs mt-0.5">Your payment requests will appear here</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
                    {['ID / Date', 'Plan', 'Amount', 'Status', 'Verified On', ''].map(h => (
                      <th key={h} className="py-3 px-4 text-left text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gray-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {records.map(r => <PaymentRow key={r.id} record={r} />)}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="sm:hidden p-3">
              {records.map(r => <PaymentMobileCard key={r.id} record={r} />)}
            </div>

            {/* Pagination */}
            {total > PAGE_SIZE && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3 sm:px-5 py-3 sm:py-4 border-t border-gray-100">
                <p className="text-[10px] sm:text-xs text-gray-500 order-2 sm:order-1">
                  Page {page} of {Math.ceil(total / PAGE_SIZE)}
                </p>
                <div className="flex gap-1.5 sm:gap-2 order-1 sm:order-2">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="px-2.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition">
                    ← Prev
                  </button>
                  <button onClick={() => setPage(p => p + 1)} disabled={page >= Math.ceil(total / PAGE_SIZE)}
                    className="px-2.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition">
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}