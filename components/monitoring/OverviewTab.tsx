'use client';

import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Server, Cpu, HardDrive, Database, Activity, Wifi, ArrowUpDown, CheckCircle2, XCircle, Clock } from 'lucide-react';
import TimeSeriesChart from './TimeSeriesChart';

/* ─── Gauge Ring ─────────────────────────────────────────────── */
function GaugeRing({
  value,
  max = 100,
  size = 80,
  strokeWidth = 6,
  color,
  label,
}: {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  label: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(value / max, 1);
  const offset = circumference * (1 - pct);

  // Auto-color based on value
  const autoColor =
    value >= 90 ? '#ef4444' : value >= 70 ? '#f59e0b' : color;

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#f0f0f0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={autoColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold">{typeof value === 'number' ? value.toFixed(1) : value}%</span>
        </div>
      </div>
      <span className="text-[11px] text-gray-500 font-medium">{label}</span>
    </div>
  );
}

/* ─── Service Dot ────────────────────────────────────────────── */
function ServiceDot({ name, healthy }: { name: string; healthy: boolean }) {
  return (
    <div className="flex items-center gap-2 py-1.5 px-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition">
      <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${healthy ? 'bg-green-500' : 'bg-red-500 animate-pulse'}`} />
      <span className="text-sm capitalize">{name}</span>
      {healthy ? (
        <CheckCircle2 className="w-3.5 h-3.5 text-green-500 ml-auto" />
      ) : (
        <XCircle className="w-3.5 h-3.5 text-red-500 ml-auto" />
      )}
    </div>
  );
}

/* ─── Main Overview Tab ──────────────────────────────────────── */
export default function OverviewTab({
  resources,
  services,
  database,
  redis,
  celery,
  sse,
  cpuHistory,
  memHistory,
}: {
  resources: any;
  services: any;
  database: any;
  redis: any;
  celery: any;
  sse: any;
  cpuHistory?: any[];
  memHistory?: any[];
}) {
  // Merge CPU and Memory data by timestamp for combined chart
  const mergedCpuMem = useMemo(() => {
    const cpu = cpuHistory || [];
    const mem = memHistory || [];
    if (cpu.length === 0 && mem.length === 0) return [];

    // Build lookup from memory data by time
    const memByTime = new Map<string, number>();
    mem.forEach((p) => memByTime.set(p.time, p.value));

    // Use CPU as base, add memory value
    if (cpu.length > 0) {
      return cpu.map((p) => ({
        ...p,
        memory: memByTime.get(p.time) ?? null,
      }));
    }

    // If no CPU data, use memory as base
    const cpuByTime = new Map<string, number>();
    cpu.forEach((p) => cpuByTime.set(p.time, p.value));
    return mem.map((p) => ({
      value: p.value,
      time: p.time,
      memory: p.value,
      cpu: cpuByTime.get(p.time) ?? null,
    }));
  }, [cpuHistory, memHistory]);

  if (!resources) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-3" />
          <div className="text-gray-400 text-sm">Loading system data...</div>
        </div>
      </div>
    );
  }

  const allHealthy = services?.containers?.every((c: any) => c.healthy);

  return (
    <div className="space-y-5">
      {/* ─── Hero: System Status Banner ─── */}
      <div className={`rounded-xl p-5 ${allHealthy ? 'bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200' : 'bg-gradient-to-r from-red-50 to-orange-50 border border-red-200'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            {allHealthy ? (
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-green-600" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                <XCircle className="w-7 h-7 text-red-600" />
              </div>
            )}
            <div>
              <h3 className={`text-lg font-bold ${allHealthy ? 'text-green-800' : 'text-red-800'}`}>
                {allHealthy ? 'All Systems Operational' : 'Issues Detected'}
              </h3>
              <p className="text-sm text-gray-600">
                {services?.healthy}/{services?.total} services running
                {resources.uptime_human && ` • Uptime: ${resources.uptime_human}`}
              </p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm text-gray-600">
            <div className="text-center">
              <div className="text-2xl font-bold">{resources.process_count}</div>
              <div className="text-xs text-gray-500">Processes</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{resources.active_connections}</div>
              <div className="text-xs text-gray-500">Connections</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{resources.load_average?.['1m']}</div>
              <div className="text-xs text-gray-500">Load (1m)</div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Gauge Row: CPU, Memory, Disk, DB Cache ─── */}
      <Card>
        <CardContent className="p-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="flex flex-col items-center">
              <GaugeRing value={resources.cpu_percent} color="#3b82f6" label="CPU" />
              <div className="text-[10px] text-gray-400 mt-1">{resources.cpu_count} cores</div>
            </div>
            <div className="flex flex-col items-center">
              <GaugeRing value={resources.memory?.percent ?? 0} color="#8b5cf6" label="Memory" />
              <div className="text-[10px] text-gray-400 mt-1">{resources.memory?.used_human} / {resources.memory?.total_human}</div>
            </div>
            <div className="flex flex-col items-center">
              <GaugeRing value={resources.disk?.percent ?? 0} color="#f59e0b" label="Disk" />
              <div className="text-[10px] text-gray-400 mt-1">{resources.disk?.used_human} / {resources.disk?.total_human}</div>
            </div>
            <div className="flex flex-col items-center">
              <GaugeRing value={database?.cache_hit_ratio ?? 0} color="#10b981" label="DB Cache" />
              <div className="text-[10px] text-gray-400 mt-1">{database?.db_size || '—'}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Main Chart: CPU + Memory Combined ─── */}
      <Card>
        <CardHeader className="pb-1">
          <CardTitle className="text-sm font-medium">CPU & Memory — Last 6 Hours</CardTitle>
        </CardHeader>
        <CardContent>
          <TimeSeriesChart
            data={mergedCpuMem}
            color="#3b82f6"
            type="area"
            secondaryField="memory"
            secondaryColor="#8b5cf6"
            secondaryLabel="Memory"
            height={180}
          />
          <div className="flex items-center justify-center gap-6 mt-2 text-xs text-gray-500">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1 rounded bg-blue-500 inline-block" />
              CPU
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-1 rounded bg-purple-500 inline-block" />
              Memory
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-dashed border-yellow-500 inline-block" style={{width: 12}} />
              Warning (80%)
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ─── Services + Quick Stats Row ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Services Grid */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Server className="w-4 h-4" /> Services
              <Badge variant={allHealthy ? 'default' : 'destructive'} className="text-[10px] ml-auto">
                {services?.healthy}/{services?.total}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {services?.containers?.map((c: any) => (
              <ServiceDot key={c.name} name={c.name} healthy={c.healthy} />
            ))}
          </CardContent>
        </Card>

        {/* Quick Info Cards */}
        <div className="lg:col-span-2 grid grid-cols-2 gap-3">
          {/* Redis */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center">
                  <Database className="w-4 h-4 text-red-600" />
                </div>
                <div>
                  <div className="text-xs text-gray-500">Redis</div>
                  <Badge variant={redis?.healthy ? 'default' : 'destructive'} className="text-[9px]">
                    {redis?.healthy ? 'Healthy' : 'Down'}
                  </Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="text-gray-400">Memory</div>
                  <div className="font-semibold">{redis?.memory_used}</div>
                </div>
                <div>
                  <div className="text-gray-400">Hit Rate</div>
                  <div className="font-semibold">{redis?.hit_rate}%</div>
                </div>
                <div>
                  <div className="text-gray-400">Clients</div>
                  <div className="font-semibold">{redis?.connected_clients}</div>
                </div>
                <div>
                  <div className="text-gray-400">Keys</div>
                  <div className="font-semibold">{redis?.total_keys}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Celery */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                  <Activity className="w-4 h-4 text-green-600" />
                </div>
                <div>
                  <div className="text-xs text-gray-500">Celery</div>
                  <Badge variant={celery?.healthy ? 'default' : 'destructive'} className="text-[9px]">
                    {celery?.healthy ? 'Online' : 'Offline'}
                  </Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="text-gray-400">Workers</div>
                  <div className="font-semibold">{celery?.worker_count ?? 0}</div>
                </div>
                <div>
                  <div className="text-gray-400">Pending</div>
                  <div className="font-semibold">{celery?.pending_tasks ?? 0}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* SSE */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                  <Wifi className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <div className="text-xs text-gray-500">SSE Server</div>
                  <Badge variant={sse?.healthy ? 'default' : 'destructive'} className="text-[9px]">
                    {sse?.status || 'unknown'}
                  </Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="text-gray-400">Active</div>
                  <div className="font-semibold">{sse?.active_conns ?? 0}</div>
                </div>
                <div>
                  <div className="text-gray-400">Max</div>
                  <div className="font-semibold">{sse?.max_conns ?? 10000}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Network */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                  <ArrowUpDown className="w-4 h-4 text-purple-600" />
                </div>
                <div>
                  <div className="text-xs text-gray-500">Network</div>
                  <Badge variant="default" className="text-[9px]">Active</Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <div className="text-gray-400">Upload</div>
                  <div className="font-semibold text-green-600">{resources.network?.send_rate_human || '0 B/s'}</div>
                </div>
                <div>
                  <div className="text-gray-400">Download</div>
                  <div className="font-semibold text-blue-600">{resources.network?.recv_rate_human || '0 B/s'}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ─── Bottom Info Strip ─── */}
      <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs text-gray-400 py-2">
        <div className="flex items-center gap-1.5">
          <Clock className="w-3 h-3" />
          Uptime: <span className="text-gray-600 font-medium">{resources.uptime_human}</span>
        </div>
        <div>
          Load: <span className="text-gray-600 font-medium">{resources.load_average?.['1m']}/{resources.load_average?.['5m']}/{resources.load_average?.['15m']}</span>
        </div>
        <div>
          Cores: <span className="text-gray-600 font-medium">{resources.cpu_count}</span> ({resources.cpu_count_physical} physical)
        </div>
        <div>
          DB Connections: <span className="text-gray-600 font-medium">{database?.active_connections}/{database?.max_connections}</span>
        </div>
      </div>
    </div>
  );
}
