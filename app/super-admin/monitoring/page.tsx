'use client';

import { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RefreshCw, LayoutDashboard, Cpu, HardDrive, Database, Server, AlertTriangle, ChevronDown, X } from 'lucide-react';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';

import OverviewTab from '@/components/monitoring/OverviewTab';
import CpuMemoryTab from '@/components/monitoring/CpuMemoryTab';
import DiskNetworkTab from '@/components/monitoring/DiskNetworkTab';
import DatabaseTab from '@/components/monitoring/DatabaseTab';
import ServicesTab from '@/components/monitoring/ServicesTab';
import AlertsTab from '@/components/monitoring/AlertsTab';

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

/** Payload of the `alert_raised` event published by the metrics beat task. */
interface AlertRaisedEvent {
  id: number;
  metric_name: string;
  label?: string;
  severity: 'warning' | 'critical';
  message: string;
  current_value: number;
  threshold_value: number;
  created_at: string;
}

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

export default function MonitoringDashboard() {
  const [services, setServices] = useState<any>(null);
  const [resources, setResources] = useState<any>(null);
  const [database, setDatabase] = useState<any>(null);
  const [redis, setRedis] = useState<any>(null);
  const [celery, setCelery] = useState<any>(null);
  const [sse, setSse] = useState<any>(null);
  const [postfix, setPostfix] = useState<any>(null);
  const [requests, setRequests] = useState<any>(null);
  const [topProcesses, setTopProcesses] = useState<any>(null);
  const [alerts, setAlerts] = useState<any>(null);
  const [alertConfig, setAlertConfig] = useState<any>(null);

  // History data
  const [cpuHistory, setCpuHistory] = useState<any[]>([]);
  const [memHistory, setMemHistory] = useState<any[]>([]);
  const [diskHistory, setDiskHistory] = useState<any[]>([]);
  const [networkHistory, setNetworkHistory] = useState<any[]>([]);
  const [dbHistory, setDbHistory] = useState<any[]>([]);

  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  // Live alerts: the 2-minute metrics beat task publishes `alert_raised` to each
  // super admin's stream, so a new alert shows up here the moment it fires
  // instead of waiting for the next 10s poll. Stream is shared by RealtimeProvider.
  const realtime = useRealtimeStream();
  const [liveAlert, setLiveAlert] = useState<AlertRaisedEvent | null>(null);

  const fetchRealtime = useCallback(async () => {
    try {
      const [s, r, db, rd, ce, sse, pf, rq, tp, al, ac] = await Promise.allSettled([
        fetchMonitor('/api/v1/admin/system/services/'),
        fetchMonitor('/api/v1/admin/system/resources/'),
        fetchMonitor('/api/v1/admin/system/database/'),
        fetchMonitor('/api/v1/admin/system/redis/'),
        fetchMonitor('/api/v1/admin/system/celery/'),
        fetchMonitor('/api/v1/admin/system/sse/'),
        fetchMonitor('/api/v1/admin/system/postfix/'),
        fetchMonitor('/api/v1/admin/system/requests/'),
        fetchMonitor('/api/v1/admin/system/top-processes/?n=8'),
        fetchMonitor('/api/v1/admin/system/alerts/'),
        fetchMonitor('/api/v1/admin/system/alerts/config/'),
      ]);

      if (s.status === 'fulfilled') setServices(s.value);
      if (r.status === 'fulfilled') setResources(r.value);
      if (db.status === 'fulfilled') setDatabase(db.value);
      if (rd.status === 'fulfilled') setRedis(rd.value);
      if (ce.status === 'fulfilled') setCelery(ce.value);
      if (sse.status === 'fulfilled') setSse(sse.value);
      if (pf.status === 'fulfilled') setPostfix(pf.value);
      if (rq.status === 'fulfilled') setRequests(rq.value);
      if (tp.status === 'fulfilled') setTopProcesses(tp.value);
      if (al.status === 'fulfilled') setAlerts(al.value);
      if (ac.status === 'fulfilled') setAlertConfig(ac.value);

      setLastRefresh(new Date());
    } catch (err) {
      console.error('Monitor fetch error:', err);
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    try {
      const [cpu, mem, disk, net, db] = await Promise.allSettled([
        fetchMonitor('/api/v1/admin/system/history/cpu/?hours=6'),
        fetchMonitor('/api/v1/admin/system/history/memory/?hours=6'),
        fetchMonitor('/api/v1/admin/system/history/disk/?hours=24'),
        fetchMonitor('/api/v1/admin/system/history/network/?hours=6'),
        fetchMonitor('/api/v1/admin/system/history/database/?hours=6'),
      ]);

      if (cpu.status === 'fulfilled') setCpuHistory(cpu.value.points || []);
      if (mem.status === 'fulfilled') setMemHistory(mem.value.points || []);
      if (disk.status === 'fulfilled') setDiskHistory(disk.value.points || []);
      if (net.status === 'fulfilled') setNetworkHistory(net.value.points || []);
      if (db.status === 'fulfilled') setDbHistory(db.value.points || []);
    } catch (err) {
      console.error('History fetch error:', err);
    }
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchRealtime(), fetchHistory()]);
    setLoading(false);
  }, [fetchRealtime, fetchHistory]);

  useEffect(() => {
    fetchAll();
    // Auto-refresh realtime data every 10s, history every 30s — but ONLY while
    // the tab is visible. Monitoring fires 11 realtime + 5 history requests per
    // cycle, so leaving this page backgrounded must not keep hammering the API.
    let rtInterval: ReturnType<typeof setInterval> | null = null;
    let histInterval: ReturnType<typeof setInterval> | null = null;

    const start = () => {
      if (rtInterval || histInterval) return;
      rtInterval = setInterval(() => {
        if (document.visibilityState === 'visible') fetchRealtime();
      }, 10000);
      histInterval = setInterval(() => {
        if (document.visibilityState === 'visible') fetchHistory();
      }, 30000);
    };
    const stop = () => {
      if (rtInterval) { clearInterval(rtInterval); rtInterval = null; }
      if (histInterval) { clearInterval(histInterval); histInterval = null; }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        // Catch up immediately, then resume polling.
        fetchRealtime();
        fetchHistory();
        start();
      } else {
        stop();
      }
    };

    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchAll, fetchRealtime, fetchHistory]);

  // A raised alert refreshes the dashboard the moment the beat task fires it.
  // Merged into the existing stream rather than a new EventSource.
  useEffect(() => {
    if (!realtime) return;
    return realtime.subscribe<AlertRaisedEvent>('alert_raised', (ev) => {
      setLiveAlert(ev);
      fetchRealtime();
    });
  }, [realtime, fetchRealtime]);

  const allHealthy = [services, redis, database, sse, celery, postfix]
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
          <span
            className={`inline-flex items-center gap-1 text-xs ${
              realtime?.connected ? 'text-green-600' : 'text-gray-400'
            }`}
            title={
              realtime?.connected
                ? 'Live alert stream connected'
                : 'Live stream offline — polling only'
            }
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                realtime?.connected ? 'animate-pulse bg-green-500' : 'bg-gray-300'
              }`}
            />
            Live
          </span>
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

      {/* Live alert pushed over SSE — the Alerts tab holds the full history. */}
      {liveAlert && (
        <div
          className={`flex items-start gap-3 rounded-xl border-l-4 p-3 ${
            liveAlert.severity === 'critical'
              ? 'border-l-red-500 bg-red-50'
              : 'border-l-yellow-500 bg-yellow-50'
          }`}
        >
          <AlertTriangle
            className={`mt-0.5 h-4 w-4 shrink-0 ${
              liveAlert.severity === 'critical' ? 'text-red-500' : 'text-yellow-600'
            }`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-1.5 py-0.5 text-xs font-bold uppercase ${
                  liveAlert.severity === 'critical'
                    ? 'bg-red-200 text-red-700'
                    : 'bg-yellow-200 text-yellow-700'
                }`}
              >
                {liveAlert.severity}
              </span>
              <span className="text-sm font-semibold">
                {liveAlert.label || liveAlert.metric_name}
              </span>
            </div>
            <p className="mt-1 text-xs text-gray-600">{liveAlert.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setLiveAlert(null)}
            className="shrink-0 rounded p-1 text-gray-400 transition-colors hover:bg-white/60 hover:text-gray-600"
            aria-label="Dismiss alert"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Tabs — Mobile: dropdown select, Desktop: horizontal tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {/* Mobile: dropdown select */}
        <div className="sm:hidden">
          <div className="relative">
            <select
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value)}
              className="w-full appearance-none bg-white border border-gray-200 rounded-xl px-4 py-3 pr-10 text-sm font-medium text-gray-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors cursor-pointer"
            >
              <option value="overview">📊 Overview</option>
              <option value="cpu-memory">💻 CPU & Memory</option>
              <option value="disk-network">💽 Disk & Network</option>
              <option value="database">🗄️ Database</option>
              <option value="services">🖥️ Services</option>
              <option value="alerts">🚨 Alerts</option>
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
        </div>

        {/* Desktop: horizontal tabs */}
        <div className="hidden sm:block">
          <TabsList className="grid grid-cols-6 w-full">
            <TabsTrigger value="overview" className="flex items-center gap-1">
              <LayoutDashboard className="w-3 h-3" /> Overview
            </TabsTrigger>
            <TabsTrigger value="cpu-memory" className="flex items-center gap-1">
              <Cpu className="w-3 h-3" /> CPU & Memory
            </TabsTrigger>
            <TabsTrigger value="disk-network" className="flex items-center gap-1">
              <HardDrive className="w-3 h-3" /> Disk & Network
            </TabsTrigger>
            <TabsTrigger value="database" className="flex items-center gap-1">
              <Database className="w-3 h-3" /> Database
            </TabsTrigger>
            <TabsTrigger value="services" className="flex items-center gap-1">
              <Server className="w-3 h-3" /> Services
            </TabsTrigger>
            <TabsTrigger value="alerts" className="flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" /> Alerts
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview">
          <OverviewTab
            resources={resources}
            services={services}
            database={database}
            redis={redis}
            celery={celery}
            sse={sse}
            cpuHistory={cpuHistory}
            memHistory={memHistory}
          />
        </TabsContent>

        <TabsContent value="cpu-memory">
          <CpuMemoryTab
            resources={resources}
            cpuHistory={cpuHistory}
            memHistory={memHistory}
            topProcesses={topProcesses}
          />
        </TabsContent>

        <TabsContent value="disk-network">
          <DiskNetworkTab
            resources={resources}
            diskHistory={diskHistory}
            networkHistory={networkHistory}
          />
        </TabsContent>

        <TabsContent value="database">
          <DatabaseTab
            database={database}
            dbHistory={dbHistory}
          />
        </TabsContent>

        <TabsContent value="services">
          <ServicesTab
            services={services}
            redis={redis}
            celery={celery}
            sse={sse}
            postfix={postfix}
          />
        </TabsContent>

        <TabsContent value="alerts">
          <AlertsTab
            alerts={alerts}
            alertConfig={alertConfig || []}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
