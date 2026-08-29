'use client';

import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  RefreshCw,
  Server,
  Database,
  Cpu,
  HardDrive,
  Activity,
  Wifi,
  AlertTriangle,
  Clock,
  Mail,
  Settings,
  ArrowUpDown,
  List,
} from 'lucide-react';

const API = process.env.NEXT_PUBLIC_API_URL ?? '';

function token() {
  return typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
}

async function fetchMonitor(path: string) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

/* ─── Status badge ────────────────────────────────────────────── */
function Badge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
        ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${ok ? 'bg-green-500' : 'bg-red-500'}`} />
      {label}
    </span>
  );
}

/* ─── Progress bar ────────────────────────────────────────────── */
function Bar({ pct, warn = 80, crit = 95 }: { pct: number; warn?: number; crit?: number }) {
  const color = pct >= crit ? 'bg-red-500' : pct >= warn ? 'bg-yellow-500' : 'bg-green-500';
  return (
    <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
    </div>
  );
}

/* ─── Section 1: Service Health ──────────────────────────────── */
function ServiceHealth({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Server className="w-4 h-4" /> Service Health
        </CardTitle>
        <Badge ok={data.healthy === data.total} label={`${data.healthy}/${data.total}`} />
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {data.containers?.map((c: any) => (
            <div key={c.name} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${c.healthy ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="font-medium">{c.name}</span>
              </div>
              <span className="text-gray-500 text-xs">{c.image}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Section 2: Server Resources ────────────────────────────── */
function ServerResources({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Cpu className="w-4 h-4" /> Server Resources
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* CPU */}
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span>CPU</span>
            <span className="font-mono">{data.cpu_percent}%</span>
          </div>
          <Bar pct={data.cpu_percent} />
          {data.cpu_per_core?.length > 0 && (
            <div className="mt-1.5 grid grid-cols-4 gap-1">
              {data.cpu_per_core.map((core: number, i: number) => (
                <div key={i} className="text-center">
                  <div className="text-[10px] text-gray-400">Core {i}</div>
                  <div className="text-xs font-mono">{core}%</div>
                  <Bar pct={core} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Memory */}
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span>Memory</span>
            <span className="font-mono">
              {data.memory?.used_human} / {data.memory?.total_human}
            </span>
          </div>
          <Bar pct={data.memory?.percent ?? 0} />
          {data.memory?.buffers !== undefined && (
            <div className="text-[10px] text-gray-400 mt-0.5">
              Buffers: {data.memory.buffers ? `${(data.memory.buffers / 1024 / 1024).toFixed(0)}MB` : '0'} | 
              Cached: {data.memory.cached ? `${(data.memory.cached / 1024 / 1024).toFixed(0)}MB` : '0'}
            </div>
          )}
        </div>

        {/* Disk */}
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span>Disk {data.disk?.mount_point && <span className="text-gray-400 text-xs">({data.disk.mount_point})</span>}</span>
            <span className="font-mono">
              {data.disk?.used_human} / {data.disk?.total_human}
            </span>
          </div>
          <Bar pct={data.disk?.percent ?? 0} />
          {data.disk?.filesystem && (
            <div className="text-[10px] text-gray-400 mt-0.5">{data.disk.filesystem}</div>
          )}
        </div>

        {/* Network Throughput */}
        <div>
          <div className="flex justify-between text-sm">
            <span className="flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3" /> Network
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-1 text-xs">
            <div className="flex items-center gap-1">
              <span className="text-green-500">TX</span>
              <span className="font-mono">{data.network?.send_rate_human ?? '0 B/s'}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-blue-500">RX</span>
              <span className="font-mono">{data.network?.recv_rate_human ?? '0 B/s'}</span>
            </div>
          </div>
          <div className="text-[10px] text-gray-400 mt-0.5">
            Total TX: {data.network?.bytes_sent_human} | RX: {data.network?.bytes_recv_human}
          </div>
        </div>

        {/* Info grid */}
        <div className="grid grid-cols-3 gap-2 text-xs text-gray-500 border-t pt-2">
          <div>
            <div className="text-gray-400">Load Avg</div>
            <div className="font-medium">{data.load_average?.['1m']}/{data.load_average?.['5m']}/{data.load_average?.['15m']}</div>
          </div>
          <div>
            <div className="text-gray-40">Connections</div>
            <div className="font-medium">{data.active_connections}</div>
          </div>
          <div>
            <div className="text-gray-400">Processes</div>
            <div className="font-medium">{data.process_count ?? '—'}</div>
          </div>
          <div>
            <div className="text-gray-400">Uptime</div>
            <div className="font-medium">{data.uptime_human}</div>
          </div>
          <div>
            <div className="text-gray-400">CPU Cores</div>
            <div className="font-medium">{data.cpu_count} ({data.cpu_count_physical}p)</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Section 3: Database ────────────────────────────────────── */
function DatabaseStatus({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Database className="w-4 h-4" /> PostgreSQL
        </CardTitle>
        <Badge ok={data.healthy} label={data.healthy ? 'Healthy' : 'Down'} />
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-gray-500 text-xs">Size</div>
            <div className="font-medium">{data.db_size}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Cache Hit</div>
            <div className="font-medium">{data.cache_hit_ratio}%</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Connections</div>
            <div className="font-medium">{data.active_connections}/{data.max_connections}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Conn Usage</div>
            <Bar pct={data.connection_percent} />
          </div>
          {data.uptime && (
            <div className="col-span-2">
              <div className="text-gray-500 text-xs">DB Uptime</div>
              <div className="font-medium text-xs">{data.uptime}</div>
            </div>
          )}
        </div>
        {data.top_tables?.length > 0 && (
          <div className="mt-2">
            <div className="text-xs text-gray-500 mb-1">Top Tables</div>
            {data.top_tables.map((t: any) => (
              <div key={t.name} className="flex justify-between text-xs py-0.5">
                <span className="truncate max-w-[160px]">{t.name}</span>
                <span className="text-gray-500">{t.size}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─── Section 4: Redis ───────────────────────────────────────── */
function RedisStatus({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <HardDrive className="w-4 h-4" /> Redis
        </CardTitle>
        <Badge ok={data.healthy} label={data.healthy ? 'Healthy' : 'Down'} />
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-gray-500 text-xs">Memory Used</div>
            <div className="font-medium">{data.memory_used}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Hit Rate</div>
            <div className="font-medium">{data.hit_rate}%</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Clients</div>
            <div className="font-medium">{data.connected_clients}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Total Keys</div>
            <div className="font-medium">{data.total_keys}</div>
          </div>
        </div>
        {data.error && <div className="text-xs text-red-500 mt-1">{data.error}</div>}
      </CardContent>
    </Card>
  );
}

/* ─── Section 5: Celery ──────────────────────────────────────── */
function CeleryStatus({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Activity className="w-4 h-4" /> Celery Workers
        </CardTitle>
        <Badge ok={data.healthy} label={data.healthy ? 'Online' : 'Offline'} />
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-gray-500 text-xs">Workers</div>
            <div className="font-medium">{data.worker_count}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Pending Tasks</div>
            <div className="font-medium">{data.pending_tasks}</div>
          </div>
        </div>
        {data.workers?.map((w: any) => (
          <div key={w.name} className="text-xs text-gray-600 border-t pt-1">
            {w.name} — {w.status} — {w.active_tasks} active, {w.reserved_tasks} reserved
          </div>
        ))}
        {data.error && <div className="text-xs text-red-500">{data.error}</div>}
      </CardContent>
    </Card>
  );
}

/* ─── Section 6: SSE ─────────────────────────────────────────── */
function SSEStatus({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Wifi className="w-4 h-4" /> SSE Server
        </CardTitle>
        <Badge ok={data.healthy} label={data.status ?? 'unknown'} />
      </CardHeader>
      <CardContent className="text-sm text-gray-500">
        Real-time push notifications server
      </CardContent>
    </Card>
  );
}

/* ─── Section 7: Request Metrics ─────────────────────────────── */
function RequestMetrics({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Clock className="w-4 h-4" /> Requests (Last Hour)
        </CardTitle>
        <Badge ok={data.error_rate < 5} label={data.error_rate < 5 ? 'Normal' : 'High Errors'} />
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-gray-500 text-xs">Total</div>
            <div className="font-medium">{data.requests_last_hour}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Avg RPM</div>
            <div className="font-medium">{data.requests_per_minute}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Errors</div>
            <div className="font-medium">{data.errors_last_hour}</div>
          </div>
          <div>
            <div className="text-gray-500 text-xs">Error Rate</div>
            <div className="font-medium">{data.error_rate}%</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Section 8: Top Processes ───────────────────────────────── */
function TopProcesses({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <List className="w-4 h-4" /> Top Processes
        </CardTitle>
        <span className="text-xs text-gray-500">{data.total_processes} total</span>
      </CardHeader>
      <CardContent>
        <div className="text-xs text-gray-500 mb-1 font-medium">By Memory</div>
        <div className="space-y-1">
          {data.by_memory?.slice(0, 6).map((p: any, i: number) => (
            <div key={`${p.pid}-${i}`} className="flex items-center justify-between text-xs">
              <span className="font-medium truncate max-w-[120px]">{p.name}</span>
              <div className="flex gap-2 text-gray-500">
                <span>{p.memory_mb}MB</span>
                <span>{p.memory_percent}%</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Section 9: Alert History ───────────────────────────────── */
function AlertHistory({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" /> Alerts
        </CardTitle>
        <span className="text-xs text-gray-500">{data.total} total</span>
      </CardHeader>
      <CardContent>
        {data.alerts?.length > 0 ? (
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {data.alerts.map((a: any) => (
              <div key={a.id} className="text-xs border-b pb-1 last:border-0">
                <div className="flex justify-between">
                  <span className={`font-medium ${a.severity === 'critical' ? 'text-red-600' : 'text-yellow-600'}`}>
                    {a.severity?.toUpperCase()}: {a.metric_name}
                  </span>
                  <span className="text-gray-400">{new Date(a.created_at).toLocaleString()}</span>
                </div>
                <div className="text-gray-500">{a.message}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-sm text-gray-400 text-center py-4">No alerts — all clear</div>
        )}
      </CardContent>
    </Card>
  );
}

/* ─── Section 10: Alert Config ───────────────────────────────── */
function AlertConfig({ data }: { data: any }) {
  if (!data) return <Skeleton />;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Mail className="w-4 h-4" /> Email Alerts
        </CardTitle>
        <Settings className="w-3 h-3 text-gray-400" />
      </CardHeader>
      <CardContent>
        <div className="space-y-1.5 text-xs">
          {data.map((c: any) => (
            <div key={c.id} className="flex justify-between items-center">
              <span className="font-medium">{c.metric_name}</span>
              <div className="flex gap-2 text-gray-500">
                <span className={c.enabled ? 'text-green-600' : 'text-gray-400'}>
                  {c.enabled ? 'ON' : 'OFF'}
                </span>
                {c.email_alerts && <Mail className="w-3 h-3 text-blue-500" />}
                <span>W:{c.warning_threshold}% C:{c.critical_threshold}%</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ─── Skeleton ────────────────────────────────────────────────── */
function Skeleton() {
  return (
    <Card className="animate-pulse">
      <CardContent className="py-6">
        <div className="h-4 bg-gray-200 rounded w-1/3 mb-2" />
        <div className="h-3 bg-gray-200 rounded w-2/3" />
      </CardContent>
    </Card>
  );
}

/* ─── Main Dashboard ─────────────────────────────────────────── */
export default function MonitoringDashboard() {
  const [services, setServices] = useState<any>(null);
  const [resources, setResources] = useState<any>(null);
  const [database, setDatabase] = useState<any>(null);
  const [redis, setRedis] = useState<any>(null);
  const [celery, setCelery] = useState<any>(null);
  const [sse, setSse] = useState<any>(null);
  const [requests, setRequests] = useState<any>(null);
  const [topProcesses, setTopProcesses] = useState<any>(null);
  const [alerts, setAlerts] = useState<any>(null);
  const [alertConfig, setAlertConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, r, db, rd, ce, sse, rq, tp, al, ac] = await Promise.allSettled([
        fetchMonitor('/api/v1/admin/system/services/'),
        fetchMonitor('/api/v1/admin/system/resources/'),
        fetchMonitor('/api/v1/admin/system/database/'),
        fetchMonitor('/api/v1/admin/system/redis/'),
        fetchMonitor('/api/v1/admin/system/celery/'),
        fetchMonitor('/api/v1/admin/system/sse/'),
        fetchMonitor('/api/v1/admin/system/requests/'),
        fetchMonitor('/api/v1/admin/system/top-processes/?n=6'),
        fetchMonitor('/api/v1/admin/system/alerts/'),
        fetchMonitor('/api/v1/admin/system/alerts/config/'),
      ]);

      if (s.status === 'fulfilled') setServices(s.value);
      if (r.status === 'fulfilled') setResources(r.value);
      if (db.status === 'fulfilled') setDatabase(db.value);
      if (rd.status === 'fulfilled') setRedis(rd.value);
      if (ce.status === 'fulfilled') setCelery(ce.value);
      if (sse.status === 'fulfilled') setSse(sse.value);
      if (rq.status === 'fulfilled') setRequests(rq.value);
      if (tp.status === 'fulfilled') setTopProcesses(tp.value);
      if (al.status === 'fulfilled') setAlerts(al.value);
      if (ac.status === 'fulfilled') setAlertConfig(ac.value);

      setLastRefresh(new Date());
    } catch (err) {
      console.error('Monitor fetch error:', err);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, [fetchAll]);

  const allHealthy = [services, redis, database, sse, celery]
    .filter(Boolean)
    .every((d) => d.healthy !== false);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">System Monitor</h1>
          <p className="text-sm text-gray-500 mt-1">
            Real-time infrastructure health and performance
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge ok={allHealthy} label={allHealthy ? 'All Systems Operational' : 'Issues Detected'} />
          {lastRefresh && (
            <span className="text-xs text-gray-400">
              Updated {lastRefresh.toLocaleTimeString()}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <ServiceHealth data={services} />
        <ServerResources data={resources} />
        <DatabaseStatus data={database} />
        <RedisStatus data={redis} />
        <CeleryStatus data={celery} />
        <SSEStatus data={sse} />
        <RequestMetrics data={requests} />
        <TopProcesses data={topProcesses} />
        <AlertHistory data={alerts} />
        <AlertConfig data={alertConfig} />
      </div>
    </div>
  );
}
