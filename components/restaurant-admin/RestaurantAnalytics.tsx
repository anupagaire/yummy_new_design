'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { downloadFile } from '@/lib/download';
import { parseJsonField } from '@/lib/subscription-api';

import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

// ── Types (mirror restaurant/analytics_services.py) ─────

/** Per-settlement-method columns present on every daily/monthly row. */
interface MethodColumns {
  method_cash: string;
  method_online: string;
  method_card: string;
  method_wallet: string;
  method_credit: string;
  method_unsettled: string;
  /** Cash + online + card + wallet — what the till actually took. */
  collected: string;
  credit: string;
}

interface DailyRow extends MethodColumns {
  date: string;
  orders: number;
  revenue: string;
  cancelled_orders: number;
  cancelled_value: string;
  online_revenue: string;
  dine_in_revenue: string;
}

interface MonthlyRow extends MethodColumns {
  month: string | null;
  label: string | null;
  orders: number;
  revenue: string;
  cancelled_orders: number;
  cancelled_value: string;
  online_revenue: string;
  dine_in_revenue: string;
}

interface HourlyRow {
  hour: number;
  label: string;
  orders: number;
  revenue: string;
  cancelled_orders: number;
  online_revenue: string;
  dine_in_revenue: string;
}

interface WeekdayRow {
  weekday: number;
  label: string;
  orders: number;
  revenue: string;
  cancelled_orders: number;
  cancelled_value: string;
  online_revenue: string;
  dine_in_revenue: string;
}

interface TodayMethodRow {
  method: string;
  label: string;
  amount: string;
  collected: boolean;
}

interface TodaySummary {
  date: string;
  orders: number;
  revenue_orders: number;
  revenue: string;
  collected: string;
  credit: string;
  unsettled: string;
  methods: TodayMethodRow[];
}

interface StatusRow {
  status: string;
  status_display: string;
  count: number;
  counts_as_revenue: boolean;
}

interface PopularItem {
  menu_id: number;
  name: string;
  price: string;
  total_ordered: number;
  order_count: number;
  revenue: string;
}

interface OrderStats {
  total_orders: number;
  revenue_orders: number;
  total_revenue: string;
  cancelled_orders: number;
  cancelled_value: string;
  avg_order_value: string;
  online_orders: number;
  offline_orders: number;
  online_revenue: string;
  offline_revenue: string;
  orders_by_status: StatusRow[];
  today?: TodaySummary;
  daily_breakdown: DailyRow[];
  monthly_breakdown: MonthlyRow[];
  hourly_breakdown: HourlyRow[];
  weekday_breakdown?: WeekdayRow[];
}

interface CustomerStats {
  total_unique_customers: number;
  authenticated_customers: number;
  anonymous_customers: number;
  repeat_customers: number;
}

interface PaymentMethodRow {
  method: string;
  label: string;
  orders: number;
  amount: string;
  share: number;
  /** False for credit (money owed) and unsettled orders. */
  collected: boolean;
}

interface PaymentBreakdown {
  methods: PaymentMethodRow[];
  total: string;
  collected_total: string;
  credit_total: string;
  unsettled_total: string;
}

interface DashboardData {
  order_stats: OrderStats;
  popular_items: PopularItem[];
  daily_trends: DailyRow[];
  peak_hours: HourlyRow[];
  customer_stats: CustomerStats;
  payment_breakdown?: PaymentBreakdown;
}

interface SubscriptionResponse {
  is_active: boolean;
  current_subscription: {
    plan: {
      code: string;
      name: string;
      limits: { analytics_enabled: boolean; [key: string]: any };
    };
    status: string;
  } | null;
}

// ── Formatting helpers ──────────────────────────────────

const asNumber = (value: string | number | null | undefined): number => Number(value ?? 0) || 0;

function rs(value: string | number | null | undefined): string {
  return `Rs ${asNumber(value).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

const RANGE_PRESETS = [
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
  { label: '1 year', value: 365 },
];

// ── Settlement methods ──────────────────────────────────
// Order and keys mirror analytics_services.PAYMENT_METHOD_ORDER / METHOD_SERIES_KEYS.
// Cash/wallet/card first because those are the counter's day-to-day money.
const METHODS = [
  { method: 'cash', key: 'method_cash', label: 'Cash', color: '#1baf7a', collected: true },
  { method: 'card', key: 'method_card', label: 'Card', color: '#7c5cff', collected: true },
  { method: 'wallet', key: 'method_wallet', label: 'Wallet', color: '#0ea5e9', collected: true },
  { method: 'online', key: 'method_online', label: 'Online pay', color: '#2a78d6', collected: true },
  { method: 'credit', key: 'method_credit', label: 'Credit (owed)', color: '#eda100', collected: false },
  { method: '', key: 'method_unsettled', label: 'Not settled', color: '#94a3b8', collected: false },
] as const;

const METHOD_COLORS: Record<string, string> = {
  cash: '#1baf7a',
  online: '#2a78d6',
  card: '#7c5cff',
  wallet: '#0ea5e9',
  credit: '#eda100',
  '': '#94a3b8',
};

const STATUS_COLORS: Record<string, string> = {
  delivered: '#1baf7a',
  ready: '#1baf7a',
  confirmed: '#eda100',
  preparing: '#eda100',
  pending: '#94a3b8',
  cancelled: '#e34948',
};

// ── Window (date-wise) helpers ──────────────────────────

/** `?days=N` for a preset, `?start=…&end=…` for a picked calendar range. */
function buildQuery(days: number, applied: { start: string; end: string } | null): string {
  if (applied) return `start=${applied.start}&end=${applied.end}`;
  return `days=${days}`;
}

// ── Subscription hook ───────────────────────────────────

function useAnalyticsAccess() {
  const [loading, setLoading] = useState(true);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(false);
  const [planName, setPlanName] = useState('');

  useEffect(() => {
    const check = async () => {
      try {
        const res = await apiFetch('/api/v1/subscription/subscriptions/current/');
        const data: SubscriptionResponse = await res.json();
        const limits = parseJsonField(data?.current_subscription?.plan?.limits);
        setAnalyticsEnabled(Boolean(limits.analytics_enabled));
        setPlanName(data?.current_subscription?.plan?.name || '');
      } catch (err) {
        console.error('Failed to fetch subscription:', err);
        setAnalyticsEnabled(false);
      } finally {
        setLoading(false);
      }
    };
    check();
  }, []);

  return { loading, analyticsEnabled, planName };
}

// ── Export button ───────────────────────────────────────

function ExportButton({ query }: { query: string }) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      const fallback = `analytics_${new Date().toISOString().split('T')[0]}.csv`;
      await downloadFile(`/api/v1/analytics/export/?${query}`, fallback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <button
        onClick={handleExport}
        disabled={exporting}
        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all"
        style={{
          background: exporting ? '#94a3b8' : '#513012',
          color: '#fff',
          border: 'none',
          cursor: exporting ? 'not-allowed' : 'pointer',
        }}
      >
        {exporting ? <><span className="animate-spin">⏳</span> Exporting...</> : <>📊 Export CSV</>}
      </button>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

// ── Date-wise range picker ──────────────────────────────

function RangePicker({
  days,
  applied,
  onPreset,
  onApply,
  onClear,
}: {
  days: number;
  applied: { start: string; end: string } | null;
  onPreset: (days: number) => void;
  onApply: (range: { start: string; end: string }) => void;
  onClear: () => void;
}) {
  const [start, setStart] = useState(applied?.start ?? '');
  const [end, setEnd] = useState(applied?.end ?? '');
  const invalid = Boolean(start && end && start > end);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', gap: 4, background: '#f1f5f9', borderRadius: 10, padding: 3 }}>
        {RANGE_PRESETS.map((preset) => (
          <button
            key={preset.value}
            onClick={() => onPreset(preset.value)}
            style={{
              border: 'none',
              borderRadius: 8,
              padding: '6px 10px',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              background: !applied && days === preset.value ? '#513012' : 'transparent',
              color: !applied && days === preset.value ? '#fff' : '#64748b',
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 4, background: '#f1f5f9',
          borderRadius: 10, padding: 3,
        }}
      >
        <input
          type="date"
          value={start}
          max={end || undefined}
          onChange={(e) => setStart(e.target.value)}
          aria-label="From date"
          style={{
            border: 'none', borderRadius: 8, padding: '5px 8px', fontSize: 12,
            background: '#fff', color: '#334155',
          }}
        />
        <span style={{ fontSize: 12, color: '#94a3b8' }}>→</span>
        <input
          type="date"
          value={end}
          min={start || undefined}
          onChange={(e) => setEnd(e.target.value)}
          aria-label="To date"
          style={{
            border: 'none', borderRadius: 8, padding: '5px 8px', fontSize: 12,
            background: '#fff', color: '#334155',
          }}
        />
        <button
          onClick={() => start && end && !invalid && onApply({ start, end })}
          disabled={!start || !end || invalid}
          style={{
            border: 'none', borderRadius: 8, padding: '6px 10px', fontSize: 12,
            fontWeight: 600,
            cursor: !start || !end || invalid ? 'not-allowed' : 'pointer',
            background: !start || !end || invalid ? '#cbd5e1' : '#2a78d6',
            color: '#fff',
          }}
        >
          Apply
        </button>
        {applied && (
          <button
            onClick={() => { setStart(''); setEnd(''); onClear(); }}
            style={{
              border: 'none', background: 'transparent', color: '#64748b',
              fontSize: 12, cursor: 'pointer', padding: '4px 6px',
            }}
          >
            Clear
          </button>
        )}
      </div>
      {invalid && <span style={{ fontSize: 11, color: '#dc2626' }}>From must be before To</span>}
    </div>
  );
}

// ── Metric card ─────────────────────────────────────────

function MetricCard({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'bad' | 'info' | 'good' | 'warn';
}) {
  const colors: Record<string, string> = {
    default: '#0f172a',
    bad: '#dc2626',
    info: '#2a78d6',
    good: '#1baf7a',
    warn: '#b45309',
  };
  return (
    <div style={{ background: '#f8fafc', borderRadius: 10, padding: 14 }}>
      <p style={{ fontSize: 11, color: '#64748b', fontWeight: 500, margin: 0 }}>{label}</p>
      <p style={{ fontSize: 20, fontWeight: 600, color: colors[tone], margin: '4px 0 0' }}>{value}</p>
      {hint && <p style={{ fontSize: 11, color: '#94a3b8', margin: '2px 0 0' }}>{hint}</p>}
    </div>
  );
}

// ── Locked state ────────────────────────────────────────

function AnalyticsLocked({ planName }: { planName: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Analytics</CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '40px 16px', gap: 8 }}>
          <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
            <Lock size={20} color="#64748b" />
          </div>
          <p style={{ fontSize: 15, fontWeight: 500, color: '#0f172a', margin: 0 }}>
            Analytics is a paid-plan feature
          </p>
          <p style={{ fontSize: 13, color: '#64748b', maxWidth: 320, margin: 0 }}>
            {planName ? `You're on the ${planName}. ` : ''}
            Upgrade to see daily, monthly and hourly revenue, top items and order insights.
          </p>
          <Button asChild className="mt-3">
            <Link href="/restaurant-admin/subscription">View plans</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main component ──────────────────────────────────────

export default function RestaurantAnalytics() {
  const { loading: accessLoading, analyticsEnabled, planName } = useAnalyticsAccess();
  const [days, setDays] = useState(30);
  const [applied, setApplied] = useState<{ start: string; end: string } | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const query = buildQuery(days, applied);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/v1/analytics/dashboard/?${query}`);
      if (!res.ok) throw new Error(`Failed to load analytics (${res.status})`);
      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    if (!analyticsEnabled) return;
    load();
  }, [analyticsEnabled, load]);

  const stats = data?.order_stats;
  const daily = useMemo(() => stats?.daily_breakdown ?? [], [stats]);
  const monthly = useMemo(() => stats?.monthly_breakdown ?? [], [stats]);
  const hourly = stats?.hourly_breakdown ?? [];
  const weekday = stats?.weekday_breakdown ?? [];
  const statusRows = stats?.orders_by_status ?? [];
  const topItems = data?.popular_items ?? [];
  const customers = data?.customer_stats;
  const payments = data?.payment_breakdown;
  const today = stats?.today;
  const paymentMethods = (payments?.methods ?? []).filter(
    (row) => row.orders > 0 || row.collected,
  );

  // Only spend table/chart space on methods that actually moved money in this
  // window — but never hide Cash, since the till always needs that column.
  const activeMethods = METHODS.filter(
    (m) => m.method === 'cash' || daily.some((row) => asNumber(row[m.key]) > 0),
  );

  const totalRevenue = asNumber(stats?.total_revenue);
  const cancelledValue = asNumber(stats?.cancelled_value);
  const onlineRevenue = asNumber(stats?.online_revenue);
  const dineInRevenue = asNumber(stats?.offline_revenue);
  const onlinePct = totalRevenue > 0 ? Math.round((onlineRevenue / totalRevenue) * 100) : 0;
  const collectedTotal = asNumber(payments?.collected_total);
  const creditTotal = asNumber(payments?.credit_total);

  const revenueTrend = daily.map((row) => ({
    label: shortDate(row.date),
    revenue: asNumber(row.revenue),
    collected: asNumber(row.collected),
  }));

  const dailyMethodChart = daily.map((row) => {
    const entry: Record<string, string | number> = { label: shortDate(row.date) };
    activeMethods.forEach((m) => { entry[m.method || 'unsettled'] = asNumber(row[m.key]); });
    return entry;
  });

  const hourlyData = hourly.map((row) => ({
    label: row.label,
    online: asNumber(row.online_revenue),
    dine_in: asNumber(row.dine_in_revenue),
    orders: row.orders,
  }));

  const weekdayData = weekday.map((row) => ({
    label: row.label.slice(0, 3),
    revenue: asNumber(row.revenue),
    orders: row.orders,
  }));

  const monthlyData = monthly.map((row) => ({
    label: row.label ?? '',
    revenue: asNumber(row.revenue),
    collected: asNumber(row.collected),
    orders: row.orders,
  }));

  const methodSplit = paymentMethods
    .filter((row) => asNumber(row.amount) > 0)
    .map((row) => ({
      name: row.label,
      value: asNumber(row.amount),
      color: METHOD_COLORS[row.method] || '#94a3b8',
    }));

  const channelSplit = [
    { name: 'Online', value: onlineRevenue, color: '#16a34a' },
    { name: 'Dine-in', value: dineInRevenue, color: '#b45309' },
  ].filter((row) => row.value > 0);

  const statusTotal = statusRows.reduce((sum, row) => sum + row.count, 0) || 1;

  if (accessLoading) {
    return (
      <Card>
        <CardHeader><CardTitle>Analytics</CardTitle></CardHeader>
        <CardContent>
          <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Loading analytics…</div>
        </CardContent>
      </Card>
    );
  }

  if (!analyticsEnabled) {
    return <AnalyticsLocked planName={planName} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header with range presets + custom dates + export */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, color: '#0f172a', margin: 0 }}>📊 Analytics Dashboard</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <RangePicker
            days={days}
            applied={applied}
            onPreset={(value) => { setApplied(null); setDays(value); }}
            onApply={setApplied}
            onClear={() => setApplied(null)}
          />
          <button
            onClick={load}
            title="Refresh"
            style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 10, padding: '7px 9px', cursor: 'pointer', color: '#64748b' }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <ExportButton query={query} />
        </div>
      </div>

      {applied && (
        <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>
          Showing <strong>{shortDate(applied.start)} – {shortDate(applied.end)}</strong>
        </p>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {loading && !data ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Loading analytics…</div>
      ) : (
        <>
          {/* Today (independent of the selected window) */}
          {today && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Money in today — {new Date(`${today.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' })}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginBottom: 12 }}>
                  <div>
                    <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>Takings</p>
                    <p style={{ fontSize: 20, fontWeight: 700, color: '#0f172a', margin: '2px 0 0' }}>{rs(today.revenue)}</p>
                  </div>
                  <div>
                    <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>Collected</p>
                    <p style={{ fontSize: 20, fontWeight: 700, color: '#1baf7a', margin: '2px 0 0' }}>{rs(today.collected)}</p>
                  </div>
                  <div>
                    <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>Credit owed</p>
                    <p style={{ fontSize: 20, fontWeight: 700, color: '#b45309', margin: '2px 0 0' }}>{rs(today.credit)}</p>
                  </div>
                  <div>
                    <p style={{ fontSize: 11, color: '#64748b', margin: 0 }}>Orders</p>
                    <p style={{ fontSize: 20, fontWeight: 700, color: '#334155', margin: '2px 0 0' }}>{today.orders}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {today.methods.filter((m) => asNumber(m.amount) > 0).map((m) => (
                    <span
                      key={m.method || 'unsettled'}
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        background: '#f8fafc', borderRadius: 999, padding: '4px 10px', fontSize: 12,
                        color: '#334155',
                      }}
                    >
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: METHOD_COLORS[m.method] || '#94a3b8' }} />
                      {m.label}: <strong>{rs(m.amount)}</strong>
                      {!m.collected && <em style={{ color: '#b45309', fontStyle: 'normal', fontSize: 10 }}>owed</em>}
                    </span>
                  ))}
                  {today.methods.every((m) => asNumber(m.amount) === 0) && (
                    <span style={{ fontSize: 12, color: '#94a3b8' }}>No settled orders yet today.</span>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* KPI cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
            <MetricCard label="Revenue" value={rs(totalRevenue)} hint={`${stats?.revenue_orders ?? 0} paid orders`} />
            <MetricCard label="Collected" value={rs(collectedTotal)} hint="cash + card + wallet + online" tone="good" />
            <MetricCard label="Credit owed" value={rs(creditTotal)} hint="pay-later, not collected" tone="warn" />
            <MetricCard label="Total orders" value={`${stats?.total_orders ?? 0}`} hint={`${stats?.online_orders ?? 0} online · ${stats?.offline_orders ?? 0} dine-in`} />
            <MetricCard label="Avg order value" value={rs(stats?.avg_order_value)} />
            <MetricCard label="Cancelled" value={rs(cancelledValue)} hint={`${stats?.cancelled_orders ?? 0} orders (not in revenue)`} tone={cancelledValue > 0 ? 'bad' : 'default'} />
            <MetricCard label="Online revenue" value={rs(onlineRevenue)} hint={`${onlinePct}% of revenue`} tone="info" />
            <MetricCard label="Dine-in revenue" value={rs(dineInRevenue)} hint={`${100 - onlinePct}% of revenue`} tone="info" />
          </div>

          {/* Daily revenue — every method money came in through */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Daily revenue by payment method</CardTitle>
            </CardHeader>
            <CardContent>
              {daily.length === 0 ? (
                <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '30px 0' }}>No orders in this period.</p>
              ) : (
                <>
                  <div style={{ width: '100%', height: 220, marginBottom: 14 }}>
                    <ResponsiveContainer>
                      <BarChart data={dailyMethodChart}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={20} />
                        <YAxis tick={{ fontSize: 10 }} width={52} />
                        <Tooltip formatter={(value) => rs(value as number)} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        {activeMethods.map((m) => (
                          <Bar
                            key={m.key}
                            dataKey={m.method || 'unsettled'}
                            stackId="money"
                            name={m.label}
                            fill={m.color}
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div style={{ overflowX: 'auto', maxHeight: 340, overflowY: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                      <thead>
                        <tr style={{ textAlign: 'left', color: '#64748b', position: 'sticky', top: 0, background: '#fff' }}>
                          <th style={{ padding: '6px 8px' }}>Date</th>
                          <th style={{ padding: '6px 8px', textAlign: 'right' }}>Orders</th>
                          <th style={{ padding: '6px 8px', textAlign: 'right' }}>Revenue</th>
                          {activeMethods.map((m) => (
                            <th key={m.key} style={{ padding: '6px 8px', textAlign: 'right', color: m.color }}>
                              {m.label}
                            </th>
                          ))}
                          <th style={{ padding: '6px 8px', textAlign: 'right' }}>Collected</th>
                          <th style={{ padding: '6px 8px', textAlign: 'right' }}>Cancelled</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...daily].reverse().map((row) => (
                          <tr key={row.date} style={{ borderTop: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '6px 8px', color: '#334155' }}>{shortDate(row.date)}</td>
                            <td style={{ padding: '6px 8px', textAlign: 'right', color: '#334155' }}>{row.orders}</td>
                            <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>{rs(row.revenue)}</td>
                            {activeMethods.map((m) => {
                              const value = asNumber(row[m.key]);
                              return (
                                <td
                                  key={m.key}
                                  style={{
                                    padding: '6px 8px', textAlign: 'right',
                                    color: value > 0 ? '#334155' : '#cbd5e1',
                                  }}
                                >
                                  {value > 0 ? rs(value) : '—'}
                                </td>
                              );
                            })}
                            <td style={{ padding: '6px 8px', textAlign: 'right', color: '#1baf7a', fontWeight: 600 }}>{rs(row.collected)}</td>
                            <td style={{ padding: '6px 8px', textAlign: 'right', color: row.cancelled_orders ? '#dc2626' : '#cbd5e1' }}>
                              {row.cancelled_orders ? `${rs(row.cancelled_value)} (${row.cancelled_orders})` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Revenue trend */}
            <Card>
              <CardHeader><CardTitle className="text-sm">Revenue trend</CardTitle></CardHeader>
              <CardContent>
                <div style={{ width: '100%', height: 200 }}>
                  <ResponsiveContainer>
                    <LineChart data={revenueTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={24} />
                      <YAxis tick={{ fontSize: 10 }} width={48} />
                      <Tooltip formatter={(value) => rs(value as number)} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#2a78d6" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="collected" name="Collected" stroke="#1baf7a" strokeWidth={2} dot={false} strokeDasharray="4 3" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Payment methods donut */}
            <Card>
              <CardHeader><CardTitle className="text-sm">How the money came in</CardTitle></CardHeader>
              <CardContent>
                {methodSplit.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '50px 0' }}>No settled orders in this period.</p>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <div style={{ width: 120, height: 120, flexShrink: 0 }}>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie data={methodSplit} dataKey="value" nameKey="name" innerRadius={32} outerRadius={56} paddingAngle={2}>
                            {methodSplit.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                          </Pie>
                          <Tooltip formatter={(value) => rs(value as number)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                      {methodSplit.map((entry) => (
                        <span key={entry.name} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#374151' }}>
                          <span style={{ width: 8, height: 8, borderRadius: 2, background: entry.color, display: 'inline-block' }} />
                          {entry.name}: <strong>{rs(entry.value)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Payment method table — orders + share per method */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Payment methods</CardTitle>
            </CardHeader>
            <CardContent>
              {paymentMethods.length === 0 ? (
                <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '30px 0' }}>
                  No settled orders in this period.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {paymentMethods.map((row) => (
                    <div
                      key={row.method || 'unset'}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}
                    >
                      <span
                        style={{
                          width: 8, height: 8, borderRadius: 2, flexShrink: 0,
                          background: METHOD_COLORS[row.method] || '#94a3b8',
                        }}
                      />
                      <span style={{ minWidth: 130, color: '#374151' }}>
                        {row.label}
                        {!row.collected && row.method === 'credit' && (
                          <em style={{ color: '#b45309', fontStyle: 'normal', fontSize: 10 }}>
                            {' '}· owed, not collected
                          </em>
                        )}
                        {row.method === '' && (
                          <em style={{ color: '#94a3b8', fontStyle: 'normal', fontSize: 10 }}>
                            {' '}· no method recorded
                          </em>
                        )}
                      </span>
                      <span
                        style={{
                          flex: 1, height: 6, borderRadius: 3,
                          background: '#f1f5f9', overflow: 'hidden',
                        }}
                      >
                        <span
                          style={{
                            display: 'block', height: '100%',
                            width: `${Math.max(row.share, row.amount !== '0' && row.share < 1 ? 2 : row.share)}%`,
                            background: METHOD_COLORS[row.method] || '#94a3b8',
                          }}
                        />
                      </span>
                      <span style={{ minWidth: 58, textAlign: 'right', color: '#64748b' }}>
                        {row.orders} order{row.orders === 1 ? '' : 's'}
                      </span>
                      <span style={{ minWidth: 92, textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>
                        {rs(row.amount)}
                      </span>
                      <span style={{ minWidth: 40, textAlign: 'right', color: '#94a3b8' }}>
                        {row.share}%
                      </span>
                    </div>
                  ))}

                  <div
                    style={{
                      marginTop: 4, paddingTop: 8, borderTop: '1px solid #f1f5f9',
                      display: 'flex', flexWrap: 'wrap', gap: '4px 18px', fontSize: 11,
                    }}
                  >
                    <span style={{ color: '#374151' }}>
                      Collected: <strong>{rs(payments?.collected_total)}</strong>
                    </span>
                    <span style={{ color: '#b45309' }}>
                      Credit owed (pay later): <strong>{rs(payments?.credit_total)}</strong>
                    </span>
                    {asNumber(payments?.unsettled_total) > 0 && (
                      <span style={{ color: '#64748b' }}>
                        Not settled: <strong>{rs(payments?.unsettled_total)}</strong>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Weekday performance */}
            <Card>
              <CardHeader><CardTitle className="text-sm">Revenue by day of week</CardTitle></CardHeader>
              <CardContent>
                {weekdayData.every((row) => row.revenue === 0) ? (
                  <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '50px 0' }}>No revenue yet.</p>
                ) : (
                  <div style={{ width: '100%', height: 200 }}>
                    <ResponsiveContainer>
                      <BarChart data={weekdayData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} width={48} />
                        <Tooltip formatter={(value) => rs(value as number)} />
                        <Bar dataKey="revenue" name="Revenue" fill="#513012" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Hourly income (online vs dine-in) */}
            <Card>
              <CardHeader><CardTitle className="text-sm">Hourly income — online vs dine-in</CardTitle></CardHeader>
              <CardContent>
                <div style={{ width: '100%', height: 200 }}>
                  <ResponsiveContainer>
                    <BarChart data={hourlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={2} />
                      <YAxis tick={{ fontSize: 10 }} width={48} />
                      <Tooltip formatter={(value) => rs(value as number)} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="online" stackId="revenue" fill="#16a34a" name="Online" />
                      <Bar dataKey="dine_in" stackId="revenue" fill="#b45309" name="Dine-in" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Hourly order volume */}
            <Card>
              <CardHeader><CardTitle className="text-sm">Orders by hour</CardTitle></CardHeader>
              <CardContent>
                <div style={{ width: '100%', height: 200 }}>
                  <ResponsiveContainer>
                    <BarChart data={hourlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={2} />
                      <YAxis tick={{ fontSize: 10 }} width={36} allowDecimals={false} />
                      <Tooltip formatter={(value) => [`${value}`, 'Orders']} />
                      <Bar dataKey="orders" name="Orders" fill="#2a78d6" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Monthly revenue */}
            <Card>
              <CardHeader><CardTitle className="text-sm">Monthly revenue</CardTitle></CardHeader>
              <CardContent>
                {monthlyData.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '50px 0' }}>No orders in this period.</p>
                ) : (
                  <div style={{ width: '100%', height: 200 }}>
                    <ResponsiveContainer>
                      <BarChart data={monthlyData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} width={48} />
                        <Tooltip formatter={(value) => rs(value as number)} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="revenue" name="Revenue" fill="#7c5cff" radius={[3, 3, 0, 0]} />
                        <Bar dataKey="collected" name="Collected" fill="#1baf7a" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Online vs dine-in split */}
            <Card>
              <CardHeader><CardTitle className="text-sm">Online vs dine-in</CardTitle></CardHeader>
              <CardContent>
                {channelSplit.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '50px 0' }}>No revenue yet.</p>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                    <div style={{ width: 110, height: 110, flexShrink: 0 }}>
                      <ResponsiveContainer>
                        <PieChart>
                          <Pie data={channelSplit} dataKey="value" nameKey="name" innerRadius={30} outerRadius={52} paddingAngle={2}>
                            {channelSplit.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
                      {channelSplit.map((entry) => (
                        <span key={entry.name} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#374151' }}>
                          <span style={{ width: 8, height: 8, borderRadius: 2, background: entry.color, display: 'inline-block' }} />
                          {entry.name}: <strong>{rs(entry.value)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Top selling items */}
            <Card>
              <CardHeader><CardTitle className="text-sm">Top selling items</CardTitle></CardHeader>
              <CardContent>
                {topItems.length === 0 ? (
                  <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '50px 0' }}>Not enough order data yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {topItems.slice(0, 6).map((item) => (
                      <div key={item.menu_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#334155' }}>
                        <span>{item.name}</span>
                        <span style={{ color: '#0f172a', fontWeight: 600 }}>{item.total_ordered} sold · {rs(item.revenue)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Status breakdown */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Order status breakdown</CardTitle></CardHeader>
            <CardContent>
              {statusRows.length === 0 ? (
                <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '30px 0' }}>No orders yet.</p>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div style={{ width: 110, height: 110, flexShrink: 0 }}>
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={statusRows} dataKey="count" nameKey="status_display" innerRadius={30} outerRadius={52} paddingAngle={2}>
                          {statusRows.map((entry) => <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#94a3b8'} />)}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 24px', flex: 1 }}>
                    {statusRows.map((row) => (
                      <div key={row.status} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minWidth: 130 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#374151' }}>
                          <span style={{ width: 8, height: 8, borderRadius: 2, background: STATUS_COLORS[row.status] || '#94a3b8', display: 'inline-block' }} />
                          {row.status_display}
                          {!row.counts_as_revenue && <em style={{ color: '#dc2626', fontStyle: 'normal', fontSize: 10 }}> · not revenue</em>}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 600, color: '#0f172a', marginLeft: 8 }}>
                          {row.count} · {Math.round((row.count / statusTotal) * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Customers */}
          {customers && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
              <MetricCard label="Unique customers" value={`${customers.total_unique_customers}`} />
              <MetricCard label="Repeat customers" value={`${customers.repeat_customers}`} />
              <MetricCard label="Registered" value={`${customers.authenticated_customers}`} />
              <MetricCard label="Anonymous" value={`${customers.anonymous_customers}`} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
