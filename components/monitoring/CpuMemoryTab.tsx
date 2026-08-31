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
        <Button
          key={o.hours}
          variant={value === o.hours ? 'default' : 'outline'}
          size="sm"
          className="h-7 text-xs"
          onClick={() => onChange(o.hours)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

function CoreBar({ core, index }: { core: number; index: number }) {
  const color = core >= 90 ? 'bg-red-500' : core >= 70 ? 'bg-yellow-500' : 'bg-blue-500';
  return (
    <div className="text-center">
      <div className="text-[10px] text-gray-400 mb-0.5">Core {index}</div>
      <div className="h-16 bg-gray-100 rounded relative overflow-hidden">
        <div
          className={`absolute bottom-0 left-0 right-0 ${color} rounded transition-all`}
          style={{ height: `${Math.min(core, 100)}%` }}
        />
      </div>
      <div className="text-xs font-mono mt-0.5">{core.toFixed(1)}%</div>
    </div>
  );
}

export default function CpuMemoryTab({
  resources,
  cpuHistory,
  memHistory,
  topProcesses,
}: {
  resources: any;
  cpuHistory: any[];
  memHistory: any[];
  topProcesses: any;
}) {
  const [cpuHours, setCpuHours] = useState(6);
  const [memHours, setMemHours] = useState(6);

  if (!resources) return <div className="text-center py-8 text-gray-400">Loading...</div>;

  return (
    <div className="space-y-4">
      {/* CPU Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">CPU Usage Over Time</CardTitle>
            <TimeRangeSelector value={cpuHours} onChange={setCpuHours} />
          </CardHeader>
          <CardContent>
            <TimeSeriesChart
              data={cpuHistory}
              unit="%"
              color="#3b82f6"
              type="area"
              showMax
              warningThreshold={80}
              criticalThreshold={95}
              height={250}
            />
          </CardContent>
        </Card>

        {/* Per-Core Breakdown */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Per-Core Usage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2">
              {resources.cpu_per_core?.map((core: number, i: number) => (
                <CoreBar key={i} core={core} index={i} />
              ))}
            </div>
            <div className="mt-3 text-xs text-gray-500 text-center">
              Total: {resources.cpu_percent}% | {resources.cpu_count} logical ({resources.cpu_count_physical} physical)
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Memory Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Memory Usage Over Time</CardTitle>
            <TimeRangeSelector value={memHours} onChange={setMemHours} />
          </CardHeader>
          <CardContent>
            <TimeSeriesChart
              data={memHistory}
              unit="%"
              color="#8b5cf6"
              type="area"
              showMax
              warningThreshold={80}
              criticalThreshold={95}
              height={250}
            />
          </CardContent>
        </Card>

        {/* Memory Details */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Memory Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span>Used</span>
                <span className="font-mono">{resources.memory?.used_human}</span>
              </div>
              <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-purple-500 rounded-full"
                  style={{ width: `${resources.memory?.percent ?? 0}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-gray-400">Total</span>
                <div className="font-medium">{resources.memory?.total_human}</div>
              </div>
              <div>
                <span className="text-gray-400">Available</span>
                <div className="font-medium">{resources.memory?.available_human}</div>
              </div>
              <div>
                <span className="text-gray-400">Buffers</span>
                <div className="font-medium">{resources.memory?.buffers ? `${(resources.memory.buffers / 1024 / 1024).toFixed(0)} MB` : '0'}</div>
              </div>
              <div>
                <span className="text-gray-400">Cached</span>
                <div className="font-medium">{resources.memory?.cached ? `${(resources.memory.cached / 1024 / 1024).toFixed(0)} MB` : '0'}</div>
              </div>
            </div>
            {resources.swap && (
              <div className="border-t pt-2">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-gray-400">Swap</span>
                  <span>{resources.swap.used_human} / {resources.swap.total_human}</span>
                </div>
                <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gray-400 rounded-full"
                    style={{ width: `${resources.swap.percent ?? 0}%` }}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Top Processes */}
      {topProcesses && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Top Processes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-gray-500 mb-2 font-medium">By Memory</div>
                <div className="space-y-1">
                  {topProcesses.by_memory?.slice(0, 8).map((p: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-gray-50">
                      <div className="flex items-center gap-2">
                        <span className="w-5 text-gray-400">{i + 1}</span>
                        <span className="font-medium truncate max-w-[150px]">{p.name}</span>
                      </div>
                      <div className="flex gap-3 text-gray-500">
                        <span>{p.memory_mb}MB</span>
                        <span>{p.memory_percent}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="text-xs text-gray-500 mb-2 font-medium">By CPU</div>
                <div className="space-y-1">
                  {topProcesses.by_cpu?.slice(0, 8).map((p: any, i: number) => (
                    <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-gray-50">
                      <div className="flex items-center gap-2">
                        <span className="w-5 text-gray-400">{i + 1}</span>
                        <span className="font-medium truncate max-w-[150px]">{p.name}</span>
                      </div>
                      <div className="flex gap-3 text-gray-500">
                        <span>{p.cpu_percent}%</span>
                        <span>{p.memory_mb}MB</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
