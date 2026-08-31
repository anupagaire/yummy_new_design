'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Database, Table } from 'lucide-react';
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

export default function DatabaseTab({
  database,
  dbHistory,
}: {
  database: any;
  dbHistory: any[];
}) {
  const [hours, setHours] = useState(6);

  if (!database) return <div className="text-center py-8 text-gray-400">Loading...</div>;

  return (
    <div className="space-y-4">
      {/* DB Connection Chart */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Database className="w-4 h-4" /> Database Connections Over Time
          </CardTitle>
          <TimeRangeSelector value={hours} onChange={setHours} />
        </CardHeader>
        <CardContent>
          <TimeSeriesChart
            data={dbHistory}
            color="#06b6d4"
            type="area"
            height={220}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* DB Stats */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Database Statistics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-gray-50 rounded text-center">
                <div className="text-xs text-gray-500 mb-1">DB Size</div>
                <div className="text-lg font-bold">{database.db_size}</div>
              </div>
              <div className="p-3 bg-gray-50 rounded text-center">
                <div className="text-xs text-gray-500 mb-1">Cache Hit Ratio</div>
                <div className={`text-lg font-bold ${database.cache_hit_ratio >= 99 ? 'text-green-600' : database.cache_hit_ratio >= 95 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {database.cache_hit_ratio}%
                </div>
              </div>
              <div className="p-3 bg-gray-50 rounded text-center">
                <div className="text-xs text-gray-500 mb-1">Connections</div>
                <div className="text-lg font-bold">{database.active_connections} / {database.max_connections}</div>
                <div className="h-1.5 bg-gray-200 rounded-full mt-1 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${database.connection_percent >= 80 ? 'bg-red-500' : database.connection_percent >= 50 ? 'bg-yellow-500' : 'bg-green-500'}`}
                    style={{ width: `${database.connection_percent}%` }}
                  />
                </div>
              </div>
              <div className="p-3 bg-gray-50 rounded text-center">
                <div className="text-xs text-gray-500 mb-1">DB Uptime</div>
                <div className="text-sm font-medium">{database.uptime || '—'}</div>
              </div>
            </div>
            {database.transactions && (
              <div className="border-t pt-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-500">Transactions Committed</span>
                  <span className="font-medium">{database.transactions.committed?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Transactions Rolled Back</span>
                  <span className="font-medium">{database.transactions.rolled_back?.toLocaleString()}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Tables */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Table className="w-4 h-4" /> Top Tables by Size
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-1.5">
              {database.top_tables?.map((t: any, i: number) => (
                <div key={i} className="flex items-center justify-between text-xs py-1.5 border-b border-gray-50 last:border-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-gray-400 w-4">{i + 1}.</span>
                    <span className="font-medium truncate">{t.name}</span>
                  </div>
                  <span className="text-gray-500 whitespace-nowrap ml-2">{t.size}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
