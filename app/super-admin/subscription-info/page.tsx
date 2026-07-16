'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2, Clock, XCircle, RefreshCw, Search,
  AlertTriangle, ChevronDown, ChevronUp,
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

// ─── Types ────────────────────────────────────────────────────────────────────

interface RestaurantBase {
  id: number;
  name: string;
  city?: string;
}

// current_subscription / latest_subscription come back either as a nested
// object (same shape as the /subscriptions/current/ endpoint) or, per the
// swagger doc, possibly a plain string. We handle both defensively.
interface SubscriptionInfo {
  id?: number;
  plan?: { name: string };
  status?: string;
  start_date?: string;
  end_date?: string;
  is_currently_active?: boolean;
}

interface RestaurantSubscriptionDetail {
  id: number;
  name: string;
  city: string;
  status: boolean; // restaurant's own active/inactive flag
  table_count: number;
  current_subscription: SubscriptionInfo | string | null;
  latest_subscription: SubscriptionInfo | string | null;
  // Docs say "string" but in practice this can come back as an object
  // like { is_active, message } — handled defensively in getStateLabel().
  subscription_state: string | { is_active?: boolean; message?: string | null } | null;
}

function isSubInfo(v: SubscriptionInfo | string | null): v is SubscriptionInfo {
  return !!v && typeof v === 'object';
}

function getPlanName(sub: SubscriptionInfo | string | null): string {
  if (isSubInfo(sub)) return sub.plan?.name ?? '—';
  if (typeof sub === 'string' && sub) return sub;
  return '—';
}

function getEndDate(detail: RestaurantSubscriptionDetail): string | null {
  const cur = detail.current_subscription;
  if (isSubInfo(cur) && cur.end_date) return cur.end_date;
  const latest = detail.latest_subscription;
  if (isSubInfo(latest) && latest.end_date) return latest.end_date;
  return null;
}

function getIsActive(detail: RestaurantSubscriptionDetail): boolean {
  const cur = detail.current_subscription;
  if (isSubInfo(cur) && typeof cur.is_currently_active === 'boolean') return cur.is_currently_active;
  const state = detail.subscription_state;
  if (typeof state === 'string') return state.toLowerCase().includes('active');
  if (state && typeof state === 'object' && 'is_active' in (state as any)) return !!(state as any).is_active;
  return false;
}

// subscription_state can apparently come back as either a plain string label
// ("active" / "expired" / ...) OR an object like { is_active, message }.
// This always returns a safe, renderable string — never render the raw field directly.
function getStateLabel(detail: RestaurantSubscriptionDetail): string {
  const state = detail.subscription_state as unknown;
  if (typeof state === 'string' && state) return state;
  if (state && typeof state === 'object') {
    const obj = state as { is_active?: boolean; message?: string | null };
    if (obj.message) return obj.message;
    if (typeof obj.is_active === 'boolean') return obj.is_active ? 'active' : 'inactive';
  }
  return getIsActive(detail) ? 'active' : 'inactive';
}

function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-NP', { year: 'numeric', month: 'short', day: 'numeric' });
}

function daysLeft(end: string | null) {
  if (!end) return null;
  return Math.ceil((new Date(end).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function urgencyStyle(days: number | null) {
  if (days === null) return { bg: '#f3f4f6', color: '#6b7280', label: 'No data' };
  if (days < 0) return { bg: '#f3f4f6', color: '#6b7280', label: 'Expired' };
  if (days <= 3) return { bg: '#fef2f2', color: '#dc2626', label: `${days}d left` };
  if (days <= 7) return { bg: '#fef3e2', color: '#b45309', label: `${days}d left` };
  return { bg: '#f0faf4', color: '#16a34a', label: `${days}d left` };
}

function getPageNumbers(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, '…', total];
  if (current >= total - 3) return [1, '…', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '…', current - 1, current, current + 1, '…', total];
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────


function SkeletonRow() {
  return (
    <tr className="border-b border-gray-100">
      <td className="py-4 px-4">
        <Skeleton className="h-4 w-32 bg-gray-200" />
        <Skeleton className="h-3 w-20 mt-1 bg-gray-200" />
      </td>
      <td className="py-4 px-4">
        <Skeleton className="h-4 w-24 bg-gray-200" />
      </td>
      <td className="py-4 px-4">
        <Skeleton className="h-6 w-20 rounded-full bg-gray-200" />
      </td>
      <td className="py-4 px-4">
        <Skeleton className="h-4 w-28 bg-gray-200" />
        <Skeleton className="h-3 w-20 mt-1 bg-gray-200" />
      </td>
      <td className="py-4 px-4">
        <Skeleton className="h-6 w-20 rounded-full bg-gray-200" />
      </td>
      <td className="py-4 px-4">
        <Skeleton className="h-5 w-5 bg-gray-200" />
      </td>
    </tr>
  );
}

function SkeletonStats() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
          <Skeleton className="h-3 w-16 bg-gray-200 mb-3" />
          <Skeleton className="h-6 w-12 bg-gray-200" />
        </div>
      ))}
    </div>
  );
}

// ─── Row ──────────────────────────────────────────────────────────────────────

function SubscriptionRow({ detail }: { detail: RestaurantSubscriptionDetail }) {
  const [expanded, setExpanded] = useState(false);
  const end = getEndDate(detail);
  const days = daysLeft(end);
  const urgency = urgencyStyle(days);
  const active = getIsActive(detail);
  const cur = isSubInfo(detail.current_subscription) ? detail.current_subscription : null;

  return (
    <>
      <tr className="hover:bg-gray-50 cursor-pointer transition-colors border-b border-gray-100"
        onClick={() => setExpanded(p => !p)}>
        <td className="py-4 px-4">
          <p className="font-semibold text-sm text-gray-800">{detail.name}</p>
          <p className="text-xs text-secondary">{detail.city || '—'} · ID #{detail.id}</p>
        </td>
        <td className="py-4 px-4">
          <p className="text-sm text-gray-700">{getPlanName(detail.current_subscription)}</p>
        </td>
        <td className="py-4 px-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold capitalize"
            style={{ background: active ? '#f0faf4' : '#f3f4f6', color: active ? '#16a34a' : '#6b7280' }}>
            {active ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
            {getStateLabel(detail)}
          </span>
        </td>
        <td className="py-4 px-4">
          <p className="text-sm text-gray-700">{fmtDate(end)}</p>
          {cur?.start_date && <p className="text-xs text-secondary">from {fmtDate(cur.start_date)}</p>}
        </td>
        <td className="py-4 px-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold"
            style={{ background: urgency.bg, color: urgency.color }}>
            {days !== null && days >= 0 && days <= 7 && <AlertTriangle size={11} />}
            {urgency.label}
          </span>
        </td>
        <td className="py-4 px-4">
          {expanded ? <ChevronUp size={14} className="text-secondary" /> : <ChevronDown size={14} className="text-secondary" />}
        </td>
      </tr>
      {expanded && (
        <tr style={{ background: '#fafaf9' }}>
          <td colSpan={6} className="px-6 py-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-secondary">Restaurant status</p>
                <p className="text-gray-600 text-xs">{detail.status ? 'Active business' : 'Inactive business'}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-secondary">Tables</p>
                <p className="text-gray-600 text-xs">{detail.table_count ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-secondary">Latest subscription plan</p>
                <p className="text-gray-600 text-xs">{getPlanName(detail.latest_subscription)}</p>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type FilterTab = 'expiring' | 'all' | 'active' | 'expired';

// Fetch with limited concurrency so we don't fire 200 requests at once.
async function fetchWithConcurrency<T>(items: number[], worker: (id: number) => Promise<T | null>, concurrency = 6): Promise<(T | null)[]> {
  const results: (T | null)[] = new Array(items.length).fill(null);
  let idx = 0;
  async function next(): Promise<void> {
    const current = idx++;
    if (current >= items.length) return;
    results[current] = await worker(items[current]).catch(() => null);
    return next();
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

export default function SuperAdminSubscriptionsPage() {
  const [details,    setDetails]    = useState<RestaurantSubscriptionDetail[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState('');
  const [search,     setSearch]     = useState('');
  const [tab,        setTab]        = useState<FilterTab>('expiring');
  const [windowDays, setWindowDays] = useState(11);
  const [page,       setPage]       = useState(1);
  const [total,      setTotal]      = useState(0);
  const PAGE_SIZE = 20;

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(PAGE_SIZE),
        ...(search ? { search } : {}),
      });
      // Adjust this path/shape if your restaurant list endpoint differs.
      const listData = await get<{ count: number; results: RestaurantBase[] } | RestaurantBase[]>(
        `/api/v1/restaurant/?${params}`,
      );
      const restaurants = Array.isArray(listData) ? listData : listData.results ?? [];
      const count = Array.isArray(listData) ? restaurants.length : listData.count ?? restaurants.length;

      const fetched = await fetchWithConcurrency(
        restaurants.map(r => r.id),
        (id) => get<RestaurantSubscriptionDetail>(`/api/v1/subscription/admin/restaurant-subscriptions/${id}/`),
      );

      if (fetched[0]) {
        // TEMP: check your browser console once, then remove this line.
        console.log('restaurant-subscriptions sample response:', fetched[0]);
      }

      const merged = restaurants.map((r, i) => fetched[i] ?? {
        id: r.id,
        name: r.name,
        city: r.city ?? '',
        status: true,
        table_count: 0,
        current_subscription: null,
        latest_subscription: null,
        subscription_state: 'unknown',
      });

      setDetails(merged);
      setTotal(count);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load subscriptions.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const filtered = details.filter(d => {
    const days = daysLeft(getEndDate(d));
    const active = getIsActive(d);
    if (tab === 'expiring') return active && days !== null && days >= 0 && days <= windowDays;
    if (tab === 'active') return active && (days === null || days > windowDays);
    if (tab === 'expired') return !active || (days !== null && days < 0);
    return true;
  }).sort((a, b) => {
    const da = getEndDate(a), db = getEndDate(b);
    if (!da) return 1;
    if (!db) return -1;
    return new Date(da).getTime() - new Date(db).getTime();
  });

  const expiringCount = details.filter(d => {
    const days = daysLeft(getEndDate(d));
    return getIsActive(d) && days !== null && days >= 0 && days <= windowDays;
  }).length;
  const activeCount  = details.filter(d => getIsActive(d)).length;
  const expiredCount = details.filter(d => !getIsActive(d)).length;

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: '#513012', fontFamily: 'Georgia, serif' }}>
            Subscriptions Overview
          </h1>
          <p className="text-secondary text-sm mt-1">See which restaurants are expiring soon and act before they lose access</p>
        </div>
        <button onClick={() => load(true)} disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm border border-gray-200 hover:bg-gray-50 w-fit">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Stats */}
      {loading ? <SkeletonStats /> : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'On this page', value: details.length, color: '#513012' },
            { label: 'Active',       value: activeCount,    color: '#16a34a' },
            { label: 'Expiring soon', value: expiringCount, color: '#b45309' },
            { label: 'Expired',      value: expiredCount,   color: '#dc2626' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-widest text-secondary mb-1">{label}</p>
              <p className="text-2xl font-bold" style={{ color }}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary" />
          <input type="text" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search restaurant…"
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm border border-gray-200 outline-none bg-white" />
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-gray-100 flex-wrap">
          {([
            { key: 'expiring', label: 'Expiring Soon', count: expiringCount },
            { key: 'active',   label: 'Active',         count: activeCount },
            { key: 'expired',  label: 'Expired',        count: expiredCount },
            { key: 'all',      label: 'All',            count: details.length },
          ] as { key: FilterTab; label: string; count: number }[]).map(({ key, label, count }) => (
            <button key={key} onClick={() => setTab(key)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={tab === key ? { background: '#513012', color: '#fff' } : { color: '#6b7280' }}>
              {label}{count > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs font-bold"
                  style={tab === key ? { background: 'rgba(255,255,255,0.25)', color: '#fff' } : { background: '#e5e7eb', color: '#6b7280' }}>
                  {count}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === 'expiring' && (
          <select value={windowDays} onChange={(e) => setWindowDays(Number(e.target.value))}
            className="px-3 py-2.5 rounded-xl text-sm border border-gray-200 outline-none bg-white">
            <option value={3}>Within 3 days</option>
            <option value={7}>Within 7 days</option>
            <option value={11}>Within 11 days</option>
            <option value={14}>Within 14 days</option>
            <option value={30}>Within 30 days</option>
          </select>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-semibold text-gray-800">
            {tab === 'expiring' ? `Expiring within ${windowDays} days` : tab === 'all' ? 'All Subscriptions' : `${tab.charAt(0).toUpperCase() + tab.slice(1)} Subscriptions`}
            <span className="text-sm font-normal text-secondary ml-2">({filtered.length})</span>
          </h2>
          <p className="text-xs text-secondary">Sorted by soonest expiry · Click row to expand</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
                {['Restaurant', 'Plan', 'Status', 'Expiry Date', 'Urgency', ''].map(h => (
                  <th key={h} className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-secondary">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-secondary">
                    <Clock size={40} className="mx-auto mb-3 opacity-20" />
                    <p className="font-medium">No subscriptions in this view</p>
                  </td>
                </tr>
              ) : (
                filtered.map(d => <SubscriptionRow key={d.id} detail={d} />)
              )}
            </tbody>
          </table>
        </div>

        {!loading && total > PAGE_SIZE && (() => {
          const totalPages = Math.ceil(total / PAGE_SIZE);
          return (
            <div className="flex items-center justify-between px-5 py-4 border-t border-gray-100 flex-wrap gap-2">
              <p className="text-xs text-secondary">Page {page} of {totalPages} · {total} restaurants</p>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40">←</button>
                {getPageNumbers(page, totalPages).map((p, i) =>
                  p === '…' ? (
                    <span key={`e-${i}`} className="px-2 text-xs text-gray-400 select-none">…</span>
                  ) : (
                    <button key={p} onClick={() => setPage(Number(p))}
                      className="min-w-[32px] px-2 py-1.5 rounded-lg text-xs border transition"
                      style={p === page
                        ? { background: '#513012', color: '#fff', borderColor: '#513012', fontWeight: 600 }
                        : { borderColor: '#e5e7eb', color: '#6b7280' }}>
                      {p}
                    </button>
                  )
                )}
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
                  className="px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40">→</button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}