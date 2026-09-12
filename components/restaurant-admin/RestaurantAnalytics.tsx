'use client';

import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { apiFetch } from '@/lib/api';
import { parseJsonField } from '@/lib/subscription-api';

import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

// ── Types (mirror restaurant/analytics_services.py) ─────

interface DailyRow {
  date: string;
  orders: number;
  revenue: string;
  cancelled_orders: number;
  cancelled_value: string;
  online_revenue: string;
  dine_in_revenue: string;
}

interface MonthlyRow {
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
  daily_breakdown: DailyRow[];
  monthly_breakdown: MonthlyRow[];
  hourly_breakdown: HourlyRow[];
}

interface CustomerStats {
  total_unique_customers: number;
  authenticated_customers: number;
  anonymous_customers: number;
  repeat_customers: number;
}

interface DashboardData {
  order_stats: OrderStats;
  popular_items: PopularItem[];
  daily_trends: DailyRow[];
  peak_hours: HourlyRow[];
  customer_stats: CustomerStats;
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

const STATUS_COLORS: Record<string, string> = {
  delivered: '#1baf7a',
  ready: '#1baf7a',
  confirmed: '#eda100',
  preparing: '#eda100',
  pending: '#94a3b8',
  cancelled: '#e34948',
};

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

function ExportButton({ days }: { days: number }) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      const res = await apiFetch(`/api/v1/analytics/export/?days=${days}`);
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `analytics_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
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
  tone?: 'default' | 'bad' | 'info';
}) {
  const colors: Record<string, string> = {
    default: '#0f172a',
    bad: '#dc2626',
    info: '#2a78d6',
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
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/v1/analytics/dashboard/?days=${days}`);
      if (!res.ok) throw new Error(`Failed to load analytics (${res.status})`);
      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    if (!analyticsEnabled) return;
    load();
  }, [analyticsEnabled, load]);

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

  const stats = data?.order_stats;
  const daily = stats?.daily_breakdown ?? [];
  const monthly = stats?.monthly_breakdown ?? [];
  const hourly = stats?.hourly_breakdown ?? [];
  const statusRows = stats?.orders_by_status ?? [];
  const topItems = data?.popular_items ?? [];
  const customers = data?.customer_stats;

  const totalRevenue = asNumber(stats?.total_revenue);
  const cancelledValue = asNumber(stats?.cancelled_value);
  const onlineRevenue = asNumber(stats?.online_revenue);
  const dineInRevenue = asNumber(stats?.offline_revenue);
  const onlinePct = totalRevenue > 0 ? Math.round((onlineRevenue / totalRevenue) * 100) : 0;

  const revenueTrend = daily.map((row) => ({
    label: shortDate(row.date),
    revenue: asNumber(row.revenue),
  }));

  const hourlyData = hourly.map((row) => ({
    label: row.label,
    online: asNumber(row.online_revenue),
    dine_in: asNumber(row.dine_in_revenue),
  }));

  const channelSplit = [
    { name: 'Online', value: onlineRevenue, color: '#16a34a' },
    { name: 'Dine-in', value: dineInRevenue, color: '#b45309' },
  ].filter((row) => row.value > 0);

  const statusTotal = statusRows.reduce((sum, row) => sum + row.count, 0) || 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header with range presets + export */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, color: '#0f172a', margin: 0 }}>📊 Analytics Dashboard</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 4, background: '#f1f5f9', borderRadius: 10, padding: 3 }}>
            {RANGE_PRESETS.map((preset) => (
              <button
                key={preset.value}
                onClick={() => setDays(preset.value)}
                style={{
                  border: 'none',
                  borderRadius: 8,
                  padding: '6px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: days === preset.value ? '#513012' : 'transparent',
                  color: days === preset.value ? '#fff' : '#64748b',
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <button
            onClick={load}
            title="Refresh"
            style={{ border: '1px solid #e2e8f0', background: '#fff', borderRadius: 10, padding: '7px 9px', cursor: 'pointer', color: '#64748b' }}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
          <ExportButton days={days} />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {loading && !data ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>Loading analytics…</div>
      ) : (
        <>
          {/* KPI cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
            <MetricCard label="Revenue" value={rs(totalRevenue)} hint={`${stats?.revenue_orders ?? 0} paid orders`} />
            <MetricCard label="Total orders" value={`${stats?.total_orders ?? 0}`} hint={`${stats?.online_orders ?? 0} online · ${stats?.offline_orders ?? 0} dine-in`} />
            <MetricCard label="Avg order value" value={rs(stats?.avg_order_value)} />
            <MetricCard label="Cancelled" value={rs(cancelledValue)} hint={`${stats?.cancelled_orders ?? 0} orders (not in revenue)`} tone={cancelledValue > 0 ? 'bad' : 'default'} />
            <MetricCard label="Online revenue" value={rs(onlineRevenue)} hint={`${onlinePct}% of revenue`} tone="info" />
            <MetricCard label="Dine-in revenue" value={rs(dineInRevenue)} hint={`${100 - onlinePct}% of revenue`} tone="info" />
          </div>

          {/* Daily revenue — past days */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Daily revenue</CardTitle>
            </CardHeader>
            <CardContent>
              {daily.length === 0 ? (
                <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '30px 0' }}>No orders in this period.</p>
              ) : (
                <div style={{ overflowX: 'auto', maxHeight: 340, overflowY: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                      <tr style={{ textAlign: 'left', color: '#64748b', position: 'sticky', top: 0, background: '#fff' }}>
                        <th style={{ padding: '6px 8px' }}>Date</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Orders</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Revenue</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Online</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Dine-in</th>
                        <th style={{ padding: '6px 8px', textAlign: 'right' }}>Cancelled</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...daily].reverse().map((row) => (
                        <tr key={row.date} style={{ borderTop: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '6px 8px', color: '#334155' }}>{shortDate(row.date)}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right', color: '#334155' }}>{row.orders}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>{rs(row.revenue)}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right', color: '#16a34a' }}>{rs(row.online_revenue)}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right', color: '#b45309' }}>{rs(row.dine_in_revenue)}</td>
                          <td style={{ padding: '6px 8px', textAlign: 'right', color: row.cancelled_orders ? '#dc2626' : '#cbd5e1' }}>
                            {row.cancelled_orders ? `${rs(row.cancelled_value)} (${row.cancelled_orders})` : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
                      <Tooltip formatter={(value) => [rs(value as number), 'Revenue']} />
                      <Line type="monotone" dataKey="revenue" stroke="#2a78d6" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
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
                      <Bar dataKey="online" stackId="revenue" fill="#16a34a" name="Online" />
                      <Bar dataKey="dine_in" stackId="revenue" fill="#b45309" name="Dine-in" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Monthly revenue */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Monthly revenue</CardTitle></CardHeader>
            <CardContent>
              {monthly.length === 0 ? (
                <p style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: '30px 0' }}>No orders in this period.</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10 }}>
                  {[...monthly].reverse().map((row) => (
                    <div key={row.month ?? row.label} style={{ background: '#f8fafc', borderRadius: 10, padding: 12 }}>
                      <p style={{ fontSize: 12, fontWeight: 600, color: '#334155', margin: 0 }}>{row.label}</p>
                      <p style={{ fontSize: 18, fontWeight: 700, color: '#0f172a', margin: '4px 0 0' }}>{rs(row.revenue)}</p>
                      <p style={{ fontSize: 11, color: '#94a3b8', margin: '2px 0 0' }}>
                        {row.orders} orders
                        {asNumber(row.cancelled_value) > 0 ? ` · ${rs(row.cancelled_value)} cancelled` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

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
