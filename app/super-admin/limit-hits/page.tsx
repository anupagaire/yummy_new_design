'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle, RefreshCw, Search, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton'

const API = process.env.NEXT_PUBLIC_API_URL ?? '';

function token() {
  return typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token()}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail ?? data?.message ?? 'Failed to load');
  return data as T;
}

interface LimitHitRow {
  id: number;
  restaurant_id: number;
  restaurant_name: string;
  plan_code: string;
  plan_name: string;
  limit_key: string;
  label: string;
  used: number;
  limit: number;
  period: string;
  created_on: string;
}

function fmtPeriod(period: string) {
  const [y, m] = period.split('-');
  if (!y || !m) return period;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[parseInt(m, 10) - 1] ?? m} ${y}`;
}

function fmtDateTime(d: string | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-NP', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function SkeletonRow() {
  return (
    <tr className="border-b border-gray-100">
      {Array.from({ length: 6 }).map((_, i) => (
        <td key={i} className="py-4 px-4">
          <Skeleton className="h-4 w-28 bg-gray-200" />
        </td>
      ))}
    </tr>
  );
}

export default function SuperAdminLimitHitsPage() {
  const [rows, setRows] = useState<LimitHitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [limitKey, setLimitKey] = useState('');
  const [period, setPeriod] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const PAGE_SIZE = 20;

  const LIMIT_KEY_OPTIONS = [
    { value: 'max_orders_per_month', label: 'Monthly orders' },
    { value: 'max_staff_accounts', label: 'Staff accounts' },
    { value: 'max_tables', label: 'Tables / rooms' },
    { value: 'max_branches', label: 'Branches' },
    { value: 'max_qr_codes', label: 'QR codes' },
  ];

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(PAGE_SIZE),
        ...(search ? { restaurant: search } : {}),
        ...(limitKey ? { limit_key: limitKey } : {}),
        ...(period ? { period } : {}),
      });
      const data = await get<{ count: number; results: LimitHitRow[] }>(
        `/api/v1/subscription/admin/limit-hits/?${params}`
      );
      setRows(data.results ?? []);
      setTotal(data.count ?? 0);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load limit hits.');
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search, limitKey, period]);

  useEffect(() => { load(); }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="px-2 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary">Limit Hits</h1>
          <p className="text-gray-500 text-sm mt-1">
            Which plan limit was reached in which restaurant — and when
          </p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search restaurant name…"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-200"
          />
        </div>
        <select
          value={limitKey}
          onChange={e => { setLimitKey(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-amber-200"
        >
          <option value="">All limits</option>
          {LIMIT_KEY_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        <input
          type="month"
          value={period}
          onChange={e => { setPeriod(e.target.value); setPage(1); }}
          className="px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-200"
        />
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-100 text-xs uppercase tracking-widest text-gray-500">
                <th className="py-3 px-4 font-bold">Restaurant</th>
                <th className="py-3 px-4 font-bold">Limit</th>
                <th className="py-3 px-4 font-bold">Usage</th>
                <th className="py-3 px-4 font-bold">Plan</th>
                <th className="py-3 px-4 font-bold">Month</th>
                <th className="py-3 px-4 font-bold">Recorded</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-gray-400">
                    No limit hits recorded{search || limitKey || period ? ' for these filters' : ''}.
                  </td>
                </tr>
              ) : (
                rows.map(row => (
                  <tr key={row.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="py-4 px-4">
                      <p className="font-semibold text-sm text-gray-800 flex items-center gap-2 flex-wrap">
                        {row.restaurant_name}
                      </p>
                      <p className="text-xs text-gray-500">ID #{row.restaurant_id}</p>
                    </td>
                    <td className="py-4 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                        style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid rgba(220,38,38,0.2)' }}>
                        <AlertTriangle size={10} />
                        {row.label}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <p className="text-sm font-semibold text-gray-700">{row.used}/{row.limit}</p>
                    </td>
                    <td className="py-4 px-4 text-sm text-gray-600">{row.plan_name || row.plan_code}</td>
                    <td className="py-4 px-4 text-sm text-gray-700">{fmtPeriod(row.period)}</td>
                    <td className="py-4 px-4 text-xs text-gray-500">{fmtDateTime(row.created_on)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
          <p className="text-xs text-gray-500">
            {total} hit{total === 1 ? '' : 's'} · page {page} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={12} /> Prev
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next <ChevronRight size={12} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}