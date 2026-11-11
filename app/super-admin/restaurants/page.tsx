'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Archive, ArchiveRestore, CheckCircle2, ChevronDown, ChevronUp,
  Clock, History, Loader2, RefreshCw, Search, Store, Trash2, X, XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { apiFetch } from '@/lib/api';
import {
  adminSubscriptionsApi,
  type AdminSubscriptionHistoryTerm,
} from '@/lib/subscription-api';
import Swal from 'sweetalert2';

const Toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 2500,
  timerProgressBar: true,
  didOpen: (t) => {
    t.addEventListener('mouseenter', Swal.stopTimer);
    t.addEventListener('mouseleave', Swal.resumeTimer);
  },
});

// ─── Types ────────────────────────────────────────────────────────────────────

interface SubscriptionInfo {
  id?: number;
  plan?: { name: string };
  status?: string;
  start_date?: string;
  end_date?: string;
  is_currently_active?: boolean;
}

interface LimitHit {
  limit_key: string;
  label: string;
  used: number;
  limit: number;
  period: string;
}

interface RestaurantSubscriptionDetail {
  id: number;
  name: string;
  city: string;
  status: boolean; // restaurant's own active/inactive flag
  venue_type?: 'restaurant' | 'hotel';
  custom_domain?: string | null;
  table_count: number;
  room_count?: number;
  current_subscription: SubscriptionInfo | string | null;
  latest_subscription: SubscriptionInfo | string | null;
  subscription_state: string | { is_active?: boolean; message?: string | null } | null;
  order_limit_reached?: boolean;
  limit_hits?: LimitHit[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
  if (state && typeof state === 'object' && 'is_active' in state) return !!state.is_active;
  return false;
}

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

function fmtDate(d: string | null | undefined) {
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

/** Pull the most useful message out of a DRF error body. */
function readError(data: unknown, fallback = 'Request failed.'): string {
  const asText = (v: unknown): string | null => {
    if (typeof v === 'string') return v;
    if (Array.isArray(v) && v.length) return String(v[0]);
    return null;
  };
  if (data && typeof data === 'object') {
    const body = data as Record<string, unknown>;
    const nested = body.errors as Record<string, unknown> | undefined;
    return (
      asText(body.confirm_name) ??
      asText(body.detail) ??
      asText(nested?.detail) ??
      asText(body.message) ??
      fallback
    );
  }
  return fallback;
}

// ─── Skeletons ────────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <tr className="border-b border-gray-100">
      <td className="py-4 px-4">
        <Skeleton className="h-4 w-32 bg-gray-200" />
        <Skeleton className="h-3 w-20 mt-1 bg-gray-200" />
      </td>
      <td className="py-4 px-4"><Skeleton className="h-4 w-24 bg-gray-200" /></td>
      <td className="py-4 px-4"><Skeleton className="h-6 w-20 rounded-full bg-gray-200" /></td>
      <td className="py-4 px-4">
        <Skeleton className="h-4 w-28 bg-gray-200" />
        <Skeleton className="h-3 w-20 mt-1 bg-gray-200" />
      </td>
      <td className="py-4 px-4"><Skeleton className="h-6 w-20 rounded-full bg-gray-200" /></td>
      <td className="py-4 px-4"><Skeleton className="h-5 w-5 bg-gray-200" /></td>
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

function SubscriptionRow({
  detail,
  onOpenHistory,
  onDelete,
  onToggleArchive,
}: {
  detail: RestaurantSubscriptionDetail;
  onOpenHistory: (detail: RestaurantSubscriptionDetail) => void;
  onDelete: (detail: RestaurantSubscriptionDetail) => void;
  onToggleArchive: (detail: RestaurantSubscriptionDetail) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const end = getEndDate(detail);
  const days = daysLeft(end);
  const urgency = urgencyStyle(days);
  const active = getIsActive(detail);
  const cur = isSubInfo(detail.current_subscription) ? detail.current_subscription : null;
  const limitHit = detail.order_limit_reached === true;

  return (
    <>
      <tr className="hover:bg-gray-50 cursor-pointer transition-colors border-b border-gray-100"
        onClick={() => setExpanded(p => !p)}>
        <td className="py-4 px-4">
          <p className="font-semibold text-sm text-gray-800 flex items-center gap-2 flex-wrap">
            {detail.name}
            {!detail.status && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide"
                style={{ background: '#f3f4f6', color: '#6b7280', border: '1px solid #e5e7eb' }}>
                <Archive size={10} /> Archived
              </span>
            )}
            {limitHit && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.25)' }}>
                <AlertTriangle size={10} /> Limit reached
              </span>
            )}
          </p>
          <p className="text-xs text-gray-500">{detail.city || '—'} · ID #{detail.id}</p>
          {detail.custom_domain && (
            <p className="text-xs text-gray-400">{detail.custom_domain}</p>
          )}
        </td>
        <td className="py-4 px-4"><p className="text-sm text-gray-700">{getPlanName(detail.current_subscription)}</p></td>
        <td className="py-4 px-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold capitalize"
            style={{ background: active ? '#f0faf4' : '#f3f4f6', color: active ? '#16a34a' : '#6b7280' }}>
            {active ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
            {getStateLabel(detail)}
          </span>
        </td>
        <td className="py-4 px-4">
          <p className="text-sm text-gray-700">{fmtDate(end)}</p>
          {cur?.start_date && <p className="text-xs text-gray-500">from {fmtDate(cur.start_date)}</p>}
        </td>
        <td className="py-4 px-4">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold"
            style={{ background: urgency.bg, color: urgency.color }}>
            {days !== null && days >= 0 && days <= 7 && <AlertTriangle size={11} />}
            {urgency.label}
          </span>
        </td>
        <td className="py-4 px-4">
          {expanded ? <ChevronUp size={14} className="text-gray-500" /> : <ChevronDown size={14} className="text-gray-500" />}
        </td>
      </tr>
      {expanded && (
        <tr style={{ background: '#fdf6ec', borderLeft: '3px solid #e3b873' }}>
          <td colSpan={6} className="px-6 py-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Restaurant status</p>
                <p className="text-gray-600 text-xs">{detail.status ? 'Active business' : 'Inactive business'}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">
                  {detail.venue_type === 'hotel' ? 'Rooms' : 'Tables'}
                </p>
                <p className="text-gray-600 text-xs">
                  {(detail.venue_type === 'hotel' ? detail.room_count : detail.table_count) ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Latest subscription plan</p>
                <p className="text-gray-600 text-xs">{getPlanName(detail.latest_subscription)}</p>
              </div>
            </div>
            {(detail.limit_hits ?? []).length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-widest mb-2 text-gray-500">Limits hit</p>
                <div className="flex flex-wrap gap-2">
                  {(detail.limit_hits ?? []).map(hit => (
                    <span key={`${hit.limit_key}-${hit.period}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold"
                      style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid rgba(220,38,38,0.2)' }}>
                      <AlertTriangle size={10} />
                      {hit.label} {hit.used}/{hit.limit} · {hit.period}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-5 pt-4 border-t border-amber-200/60 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onOpenHistory(detail); }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-white"
                style={{ background: '#513012' }}>
                <History size={13} /> View subscription history
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onToggleArchive(detail); }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-white"
                style={{ background: detail.status ? '#4b5563' : '#16a34a' }}>
                {detail.status ? <Archive size={13} /> : <ArchiveRestore size={13} />}
                {detail.status ? 'Archive restaurant' : 'Restore restaurant'}
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onDelete(detail); }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-white"
                style={{ background: '#dc2626' }}>
                <Trash2 size={13} /> Delete restaurant
              </button>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type FilterTab = 'expiring' | 'all' | 'active' | 'expired';

export default function SuperAdminRestaurantsPage() {
  const [details,    setDetails]    = useState<RestaurantSubscriptionDetail[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState('');
  const [search,     setSearch]     = useState('');
  const [tab,        setTab]        = useState<FilterTab>('expiring');
  const [windowDays, setWindowDays] = useState(11);
  const [page,       setPage]       = useState(1);
  const [total,      setTotal]      = useState(0);
  const [historyFor, setHistoryFor] = useState<{ id: number; name: string } | null>(null);

  // Deletion flow
  const [target,   setTarget]   = useState<RestaurantSubscriptionDetail | null>(null);
  const [typed,    setTyped]    = useState('');
  const [deleting, setDeleting] = useState(false);

  // Archive / restore flow
  const [archiveTarget, setArchiveTarget] = useState<RestaurantSubscriptionDetail | null>(null);
  const [archiving,     setArchiving]     = useState(false);

  const PAGE_SIZE = 20;

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(PAGE_SIZE),
        ...(search ? { search } : {}),
      });
      // One call returns restaurant + subscription data for every restaurant
      // (including ones with no subscription), so no per-row requests.
      const res = await apiFetch(`/api/v1/subscription/admin/restaurant-subscriptions/?${params}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail ?? data?.message ?? 'Failed to load restaurants.');
      const items: RestaurantSubscriptionDetail[] = Array.isArray(data) ? data : data.results ?? [];
      setDetails(items);
      setTotal(Array.isArray(data) ? items.length : data.count ?? items.length);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load restaurants.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => details.filter(d => {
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
  }), [details, tab, windowDays]);

  const expiringCount = details.filter(d => {
    const days = daysLeft(getEndDate(d));
    return getIsActive(d) && days !== null && days >= 0 && days <= windowDays;
  }).length;
  const activeCount  = details.filter(d => getIsActive(d)).length;
  const expiredCount = details.filter(d => !getIsActive(d)).length;

  // ── Delete ──
  const openDelete = (detail: RestaurantSubscriptionDetail) => {
    setTarget(detail);
    setTyped('');
  };

  const closeDelete = () => {
    setTarget(null);
    setTyped('');
  };

  const confirmDelete = async () => {
    if (!target || typed !== target.name) return;
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/v1/restaurant/${target.id}/hard-delete/`, {
        method: 'POST',
        body: JSON.stringify({ confirm_name: typed }),
      });

      if (res.status === 204 || res.status === 200) {
        const deletedId = target.id;
        setDetails((prev) => prev.filter((d) => d.id !== deletedId));
        setTotal((t) => Math.max(0, t - 1));
        closeDelete();
        Toast.fire({ icon: 'success', title: 'Restaurant permanently deleted' });
      } else {
        const data = await res.json().catch(() => ({}));
        Toast.fire({ icon: 'error', title: readError(data, 'Failed to delete restaurant.') });
      }
    } catch (err) {
      console.error(err);
      Toast.fire({ icon: 'error', title: 'Network error while deleting' });
    } finally {
      setDeleting(false);
    }
  };

  const exactMatch = !!target && typed === target.name;

  // ── Archive / restore ──
  const openArchive = (detail: RestaurantSubscriptionDetail) => setArchiveTarget(detail);
  const closeArchive = () => setArchiveTarget(null);

  const confirmArchive = async () => {
    if (!archiveTarget || archiving) return;
    const id = archiveTarget.id;
    const nextStatus = !archiveTarget.status;
    setArchiving(true);
    try {
      const res = await apiFetch(
        `/api/v1/restaurant/${id}/${nextStatus ? 'restore' : 'archive'}/`,
        { method: 'POST' },
      );
      if (res.ok) {
        setDetails((prev) => prev.map((d) => (d.id === id ? { ...d, status: nextStatus } : d)));
        closeArchive();
        Toast.fire({
          icon: 'success',
          title: nextStatus ? 'Restaurant restored' : 'Restaurant archived',
        });
      } else {
        const data = await res.json().catch(() => ({}));
        Toast.fire({ icon: 'error', title: readError(data) });
      }
    } catch (err) {
      console.error(err);
      Toast.fire({ icon: 'error', title: 'Network error while updating the restaurant' });
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="px-2 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-primary flex items-center gap-2">
            <Store className="w-7 h-7" />
            Restaurants
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Every restaurant with its subscription state. Archive a restaurant to retire it — its menu,
            orders, subscriptions and inventory are kept and nothing is deleted. Deleting is permanent and
            removes all of that plus its user accounts.
          </p>
        </div>
        <button onClick={() => load(true)} disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm border border-gray-200 hover:bg-gray-50 w-fit">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Stats */}
      {loading ? <SkeletonStats /> : (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
          {[
            { label: 'On this page', value: details.length, color: '#513012' },
            { label: 'Active',       value: activeCount,    color: '#16a34a' },
            { label: 'Expiring soon', value: expiringCount, color: '#b45309' },
            { label: 'Expired',      value: expiredCount,   color: '#dc2626' },
            { label: 'Limit reached', value: details.filter(d => d.order_limit_reached === true).length, color: '#dc2626' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-1">{label}</p>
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
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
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
            {tab === 'expiring' ? `Expiring within ${windowDays} days` : tab === 'all' ? 'All Restaurants' : `${tab.charAt(0).toUpperCase() + tab.slice(1)} Restaurants`}
            <span className="text-sm font-normal text-gray-500 ml-2">({filtered.length})</span>
          </h2>
          <p className="text-xs text-gray-500">Sorted by soonest expiry · Click row to expand</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
                {['Restaurant', 'Plan', 'Status', 'Expiry Date', 'Urgency', ''].map(h => (
                  <th key={h} className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => <SkeletonRow key={i} />)
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-gray-500">
                    <Clock size={40} className="mx-auto mb-3 opacity-20" />
                    <p className="font-medium">No restaurants in this view</p>
                  </td>
                </tr>
              ) : (
                filtered.map(d => (
                  <SubscriptionRow
                    key={d.id}
                    detail={d}
                    onOpenHistory={(item) => setHistoryFor({ id: item.id, name: item.name })}
                    onDelete={openDelete}
                    onToggleArchive={openArchive}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && total > PAGE_SIZE && (() => {
          const totalPages = Math.ceil(total / PAGE_SIZE);
          return (
            <div className="flex items-center justify-between px-5 py-4 border-t border-gray-100 flex-wrap gap-2">
              <p className="text-xs text-gray-500">Page {page} of {totalPages} · {total} restaurants</p>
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

      <HistoryDrawer
        key={historyFor?.id ?? 'none'}
        restaurant={historyFor}
        onClose={() => setHistoryFor(null)}
      />

      {/* Archive / restore confirmation */}
      <Dialog open={!!archiveTarget} onOpenChange={(open) => { if (!open && !archiving) closeArchive(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {archiveTarget?.status ? (
                <><Archive className="w-5 h-5 text-gray-600" /> Archive restaurant</>
              ) : (
                <><ArchiveRestore className="w-5 h-5 text-green-600" /> Restore restaurant</>
              )}
            </DialogTitle>
            <DialogDescription>
              {archiveTarget?.status ? (
                <>
                  <span className="font-semibold text-gray-900">{archiveTarget?.name}</span>{' '}
                  will be retired: it disappears from public listings and menu pages, and its QR codes
                  stop working. Nothing is deleted — its menu, orders, subscriptions, inventory and user
                  accounts are kept, and you can restore it at any time. If this is a brand, its branches
                  are archived with it.
                </>
              ) : (
                <>
                  <span className="font-semibold text-gray-900">{archiveTarget?.name}</span>{' '}
                  will be active again — it reappears in public listings and its QR codes work again.
                  Branches archived with a brand stay archived until you restore each one.
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button variant="outline" onClick={closeArchive} disabled={archiving}>
              Cancel
            </Button>
            <Button
              onClick={confirmArchive}
              disabled={archiving}
              className={archiveTarget?.status ? 'bg-gray-700 hover:bg-gray-800' : 'bg-green-600 hover:bg-green-700'}
            >
              {archiving ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : archiveTarget?.status ? (
                <Archive className="w-4 h-4 mr-2" />
              ) : (
                <ArchiveRestore className="w-4 h-4 mr-2" />
              )}
              {archiveTarget?.status ? 'Archive' : 'Restore'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={!!target} onOpenChange={(open) => { if (!open && !deleting) closeDelete(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5" />
              Delete restaurant permanently
            </DialogTitle>
            <DialogDescription>
              This permanently deletes{' '}
              {/* select-none so the name cannot be copied out of the page */}
              <span className="font-semibold text-gray-900 select-none">{target?.name}</span>{' '}
              and everything it owns — menu, orders, QR codes, reviews, subscriptions,
              inventory and its user accounts. This cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="confirm-name" className="text-sm font-medium">
              Type the restaurant name exactly to confirm
            </Label>
            <Input
              id="confirm-name"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              onCopy={(e) => e.preventDefault()}
              onCut={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Type the name here"
              disabled={deleting}
            />
            <p className="text-xs text-gray-500">
              Copy &amp; paste is disabled — type it manually. The button unlocks only on an
              exact, case-sensitive match.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeDelete} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={!exactMatch || deleting}
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Subscription history drawer ──────────────────────────────

const SOURCE_LABELS: Record<string, string> = {
  trial: 'Free Trial',
  manual_payment: 'Payment',
  promo: 'Promo',
  admin: 'Admin',
};

const HISTORY_STATUS_STYLE: Record<
  AdminSubscriptionHistoryTerm['status'],
  { bg: string; color: string }
> = {
  active:    { bg: '#f0faf4', color: '#16a34a' },
  trialing:  { bg: '#eff6ff', color: '#2563eb' },
  expired:   { bg: '#f3f4f6', color: '#6b7280' },
  cancelled: { bg: '#fef2f2', color: '#dc2626' },
};

function HistoryTermCard({ term }: { term: AdminSubscriptionHistoryTerm }) {
  const style = HISTORY_STATUS_STYLE[term.status] ?? HISTORY_STATUS_STYLE.expired;
  const coverage = `${fmtDate(term.start_date)} → ${term.end_date ? fmtDate(term.end_date) : 'Unlimited'}`;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-sm text-gray-800 truncate">{term.plan?.name ?? '—'}</p>
          <p className="text-xs text-gray-500 mt-0.5">{coverage}</p>
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
            style={style}>
            {term.is_currently_active ? `${term.status} · current` : term.status}
          </span>
          <span className="text-[10px] font-semibold text-gray-500">
            {SOURCE_LABELS[term.source] ?? term.source}
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Price</p>
          <p className="text-gray-700">Rs. {parseFloat(term.effective_price || '0').toLocaleString()}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Activated by</p>
          <p className="text-gray-700 truncate">{term.activated_by_name || 'System'}</p>
        </div>
        {term.invoice && (
          <div className="col-span-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Invoice</p>
            <p className="text-gray-700">
              {term.invoice.reference} · Rs. {parseFloat(term.invoice.final_amount || '0').toLocaleString()}
              {term.invoice.paid_at ? ` · paid ${fmtDate(term.invoice.paid_at)}` : ''}
            </p>
          </div>
        )}
        {term.activation && (term.activation.from_status || term.activation.notes) && (
          <div className="col-span-2">
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Activation</p>
            <p className="text-gray-700">
              {term.activation.from_status
                ? `${term.activation.from_status} → ${term.activation.to_status}`
                : term.activation.to_status}
              {term.activation.actor_name ? ` · by ${term.activation.actor_name}` : ''}
              {term.activation.notes ? ` · ${term.activation.notes}` : ''}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function HistoryDrawer({
  restaurant,
  onClose,
}: {
  restaurant: { id: number; name: string } | null;
  onClose: () => void;
}) {
  const [terms, setTerms]     = useState<AdminSubscriptionHistoryTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  // The drawer is keyed by restaurant id at the call site, so opening another
  // restaurant remounts it with fresh state — this effect only fills it in and
  // never calls setState synchronously in its body.
  useEffect(() => {
    if (!restaurant) return;
    let cancelled = false;
    adminSubscriptionsApi
      .history(restaurant.id, 'page_size=100')
      .then((data) => { if (!cancelled) setTerms(data?.results ?? []); })
      .catch((e) => { if (!cancelled) setError(e?.message || 'Failed to load subscription history.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [restaurant]);

  if (!restaurant) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside className="relative w-full max-w-lg h-full bg-[#FAF9F6] shadow-2xl flex flex-col">
        <header className="px-5 py-4 bg-white border-b border-gray-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Subscription history</p>
            <h2 className="font-bold text-gray-800 truncate">{restaurant.name}</h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
                <div className="h-3 bg-gray-100 rounded w-1/2" />
              </div>
            ))
          ) : error ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>
          ) : terms.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <History size={40} className="mx-auto mb-3 opacity-20" />
              <p className="font-medium">No subscription history yet</p>
              <p className="text-xs mt-1">The first term is still in progress.</p>
            </div>
          ) : (
            terms.map((term) => <HistoryTermCard key={term.id} term={term} />)
          )}
        </div>
      </aside>
    </div>
  );
}
