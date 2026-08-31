'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import TimeSeriesChart from './TimeSeriesChart';

function TimeRangeSelector({ value, onChange }: { value: number; onChange: (h: number) => void }) {
  const options = [
    { label: '6h', hours: 6 },
    { label: '24h', hours: 24 },
    { label: '7d', hours: 168 },
  ];
  return (
    <div className="flex gap-1">
      {options.map((o) => (
        <Button key={o.hours} variant={value === o.hours ? 'default' : 'outline'} size="sm" className="h-7 text-xs" onClick={() => onChange(o.hours)}>
          {o.label}
        </Button>
      ))}
    </div>
  );
}

export default function DiskNetworkTab({
  resources,
  diskHistory,
  networkHistory,
}: {
  resources: any;
  diskHistory: any[];
  networkHistory: any[];
}) {
  const [diskHours, setDiskHours] = useState(24);
  const [netHours, setNetHours] = useState(6);

  if (!resources) return <div className="text-center py-8 text-gray-400">Loading...</div>;

  return (
    <div className="space-y-4">
      {/* Disk Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Disk Usage Over Time</CardTitle>
            <TimeRangeSelector value={diskHours} onChange={setDiskHours} />
          </CardHeader>
          <CardContent>
            <TimeSeriesChart
              data={diskHistory}
              unit="%"
              color="#f59e0b"
              type="area"
              showMax
              warningThreshold={80}
              criticalThreshold={90}
              height={250}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Disk Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>{resources.disk?.mount_point || '/'}</span>
                <span className="font-mono">{resources.disk?.percent}%</span>
              </div>
              <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full"
                  style={{ width: `${resources.disk?.percent ?? 0}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-gray-400">Total</span>
                <div className="font-medium">{resources.disk?.total_human}</div>
              </div>
              <div>
                <span className="text-gray-400">Used</span>
                <div className="font-medium">{resources.disk?.used_human}</div>
              </div>
              <div>
                <span className="text-gray-400">Free</span>
                <div className="font-medium">{resources.disk?.free_human}</div>
              </div>
              <div>
                <span className="text-gray-400">Filesystem</span>
                <div className="font-medium text-[10px]">{resources.disk?.filesystem}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Network Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Network Throughput</CardTitle>
            <TimeRangeSelector value={netHours} onChange={setNetHours} />
          </CardHeader>
          <CardContent>
            <TimeSeriesChart
              data={networkHistory.map((p) => ({ ...p, value: p.network_send_rate || p.value }))}
              unit="B/s"
              color="#10b981"
              type="area"
              secondaryField="network_recv_rate"
              secondaryColor="#3b82f6"
              secondaryLabel="Download"
              height={250}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Network Stats</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="text-center p-3 bg-green-50 rounded">
                <div className="text-xs text-green-600 mb-1">Upload (TX)</div>
                <div className="text-lg font-bold">{resources.network?.send_rate_human}</div>
                <div className="text-[10px] text-gray-500">Total: {resources.network?.bytes_sent_human}</div>
              </div>
              <div className="text-center p-3 bg-blue-50 rounded">
                <div className="text-xs text-blue-600 mb-1">Download (RX)</div>
                <div className="text-lg font-bold">{resources.network?.recv_rate_human}</div>
                <div className="text-[10px] text-gray-500">Total: {resources.network?.bytes_recv_human}</div>
              </div>
            </div>
            <div className="text-xs text-gray-500 text-center">
              Packets TX: {resources.network?.packets_sent?.toLocaleString()} | RX: {resources.network?.packets_recv?.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
