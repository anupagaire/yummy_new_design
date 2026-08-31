'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Server, Activity, HardDrive, Wifi, Mail } from 'lucide-react';

function ServiceCard({ service }: { service: any }) {
  return (
    <div className={`flex items-center justify-between p-3 rounded-lg border ${service.healthy ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}`}>
      <div className="flex items-center gap-3">
        <span className={`w-3 h-3 rounded-full ${service.healthy ? 'bg-green-500' : 'bg-red-500'}`} />
        <div>
          <div className="font-medium text-sm">{service.name}</div>
          <div className="text-xs text-gray-500">{service.image}</div>
        </div>
      </div>
      <div className="text-right">
        <div className={`text-xs font-medium ${service.healthy ? 'text-green-600' : 'text-red-600'}`}>
          {service.running ? 'Running' : 'Stopped'}
        </div>
        {service.ports && <div className="text-[10px] text-gray-400">:{service.ports}</div>}
      </div>
    </div>
  );
}

export default function ServicesTab({
  services,
  redis,
  celery,
  sse,
  postfix,
}: {
  services: any;
  redis: any;
  celery: any;
  sse: any;
  postfix?: any;
}) {
  return (
    <div className="space-y-4">
      {/* Service Grid */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Server className="w-4 h-4" /> Service Health
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {services?.containers?.map((c: any) => (
              <ServiceCard key={c.name} service={c} />
            ))}
          </div>
          <div className="mt-3 text-xs text-gray-500 text-center">
            {services?.healthy}/{services?.total} services healthy
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Redis */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <HardDrive className="w-4 h-4" /> Redis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Memory Used</span>
              <span className="font-medium">{redis?.memory_used}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Peak Memory</span>
              <span className="font-medium">{redis?.memory_peak}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Hit Rate</span>
              <span className={`font-medium ${(redis?.hit_rate ?? 0) >= 90 ? 'text-green-600' : (redis?.hit_rate ?? 0) >= 70 ? 'text-yellow-600' : 'text-red-600'}`}>
                {redis?.hit_rate}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Hits / Misses</span>
              <span className="font-medium">{redis?.hits} / {redis?.misses}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Clients</span>
              <span className="font-medium">{redis?.connected_clients}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Total Keys</span>
              <span className="font-medium">{redis?.total_keys}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Evicted Keys</span>
              <span className="font-medium">{redis?.evicted_keys}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Uptime</span>
              <span className="font-medium">{redis?.uptime_seconds ? `${Math.floor(redis.uptime_seconds / 3600)}h ${Math.floor((redis.uptime_seconds % 3600) / 60)}m` : '—'}</span>
            </div>
          </CardContent>
        </Card>

        {/* Celery */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Activity className="w-4 h-4" /> Celery
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Workers</span>
              <span className="font-medium">{celery?.worker_count}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Pending Tasks</span>
              <span className="font-medium">{celery?.pending_tasks}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Status</span>
              <span className={`font-medium ${celery?.healthy ? 'text-green-600' : 'text-red-600'}`}>
                {celery?.healthy ? 'Online' : 'Offline'}
              </span>
            </div>
            {celery?.workers?.map((w: any) => (
              <div key={w.name} className="border-t pt-2 mt-2">
                <div className="text-xs font-medium">{w.name}</div>
                <div className="text-[10px] text-gray-500">
                  Active: {w.active_tasks} | Reserved: {w.reserved_tasks} | Pool: {w.pool}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* SSE */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Wifi className="w-4 h-4" /> SSE Server
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Status</span>
              <span className={`font-medium ${sse?.healthy ? 'text-green-600' : 'text-red-600'}`}>
                {sse?.status || 'unknown'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Healthy</span>
              <span className="font-medium">{sse?.healthy ? 'Yes' : 'No'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Active Connections</span>
              <span className="font-semibold">{sse?.active_conns ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Max Connections</span>
              <span className="font-medium">{sse?.max_conns ?? 10000}</span>
            </div>
            {/* Connection utilization bar */}
            {sse?.max_conns > 0 && (
              <div className="mt-2">
                <div className="flex justify-between text-[10px] text-gray-400 mb-1">
                  <span>Utilization</span>
                  <span>{Math.round(((sse?.active_conns ?? 0) / sse.max_conns) * 100)}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${
                      ((sse?.active_conns ?? 0) / sse.max_conns) > 0.8
                        ? 'bg-red-500'
                        : ((sse?.active_conns ?? 0) / sse.max_conns) > 0.5
                          ? 'bg-yellow-500'
                          : 'bg-green-500'
                    }`}
                    style={{ width: `${Math.min(100, ((sse?.active_conns ?? 0) / sse.max_conns) * 100)}%` }}
                  />
                </div>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-500">Heartbeat</span>
              <span className="font-medium">{sse?.heartbeat_sec ?? 30}s</span>
            </div>
            <div className="text-xs text-gray-400 mt-2">
              Real-time push notifications for orders, reviews, and alerts
            </div>
          </CardContent>
        </Card>

        {/* Postfix / Mail Service */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Mail className="w-4 h-4" /> Mail Service (Postfix)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Status</span>
              <span className={`font-medium ${postfix?.healthy ? 'text-green-600' : 'text-red-600'}`}>
                {postfix?.status || 'unknown'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Postfix (Port 25)</span>
              <span className={`font-medium ${postfix?.running ? 'text-green-600' : 'text-red-600'}`}>
                {postfix?.running ? 'Running' : 'Stopped'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">SMTP Host</span>
              <span className="font-medium text-xs">{postfix?.smtp_host || 'N/A'}:{postfix?.smtp_port || 587}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">SMTP Reachable</span>
              <span className={`font-medium ${postfix?.smtp_reachable === true ? 'text-green-600' : postfix?.smtp_reachable === false ? 'text-red-600' : 'text-gray-400'}`}>
                {postfix?.smtp_reachable === true ? 'Yes' : postfix?.smtp_reachable === false ? 'No' : 'Unknown'}
              </span>
            </div>
            {postfix?.queue_size !== null && postfix?.queue_size !== undefined && (
              <div className="flex justify-between">
                <span className="text-gray-500">Queue Size</span>
                <span className="font-medium">{postfix.queue_size} emails</span>
              </div>
            )}
            <div className="text-xs text-gray-400 mt-2">
              {postfix?.healthy ? '✅ Mail delivery operational' : '⚠️ Mail delivery may be affected'}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
