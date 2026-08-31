'use client';

import { useMemo } from 'react';
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

interface ChartPoint {
  time: string;
  value: number;
  max?: number | null;
  min?: number | null;
  [key: string]: any;
}

interface TimeSeriesChartProps {
  data: ChartPoint[];
  title?: string;
  unit?: string;
  color?: string;
  secondaryField?: string;
  secondaryColor?: string;
  secondaryLabel?: string;
  warningThreshold?: number;
  criticalThreshold?: number;
  height?: number;
  type?: 'area' | 'line';
  showMax?: boolean;
  formatValue?: (v: number) => string;
}

function formatTime(isoString: string, resolution: string): string {
  const d = new Date(isoString);
  if (resolution === '1h') {
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit' });
  }
  if (resolution === '5m') {
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }
  // 2m raw
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function defaultFormat(v: number, unit?: string): string {
  if (unit === 'B/s' || unit === 'bytes') {
    if (v >= 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(1)} MB/s`;
    if (v >= 1024) return `${(v / 1024).toFixed(1)} KB/s`;
    return `${v.toFixed(0)} B/s`;
  }
  if (unit === 'MB') {
    return `${(v / (1024 * 1024)).toFixed(0)} MB`;
  }
  if (unit === '%') {
    return `${v.toFixed(1)}%`;
  }
  return v.toFixed(1);
}

export default function TimeSeriesChart({
  data,
  unit = '%',
  color = '#3b82f6',
  secondaryField,
  secondaryColor = '#10b981',
  secondaryLabel,
  warningThreshold,
  criticalThreshold,
  height = 200,
  type = 'area',
  showMax = false,
  formatValue,
}: TimeSeriesChartProps) {
  const fmt = formatValue || ((v: number) => defaultFormat(v, unit));

  const chartData = useMemo(() => {
    return data.map((p) => ({
      ...p,
      timeLabel: formatTime(p.time, data.length > 200 ? '1h' : data.length > 50 ? '5m' : '2m'),
    }));
  }, [data]);

  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-[200px] text-gray-400 text-sm">
        No data available
      </div>
    );
  }

  const ChartComponent = type === 'area' ? AreaChart : LineChart;
  const DataComponent = type === 'area' ? Area : Line;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ChartComponent data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
        <defs>
          <linearGradient id={`gradient-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={color} stopOpacity={0.3} />
            <stop offset="95%" stopColor={color} stopOpacity={0.05} />
          </linearGradient>
          {secondaryField && (
            <linearGradient id={`gradient-${secondaryColor.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={secondaryColor} stopOpacity={0.3} />
              <stop offset="95%" stopColor={secondaryColor} stopOpacity={0.05} />
            </linearGradient>
          )}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="timeLabel"
          tick={{ fontSize: 10, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fontSize: 10, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => fmt(v)}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'white',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            fontSize: '12px',
          }}
          formatter={(value: any, name: any) => [fmt(Number(value)), name === 'value' ? 'Current' : name === 'max' ? 'Max' : String(name ?? '')]}
          labelFormatter={(_, payload) => {
            if (payload?.[0]) return new Date(payload[0].payload.time).toLocaleString();
            return '';
          }}
        />

        {/* Threshold lines */}
        {warningThreshold !== undefined && (
          <ReferenceLine
            y={warningThreshold}
            stroke="#f59e0b"
            strokeDasharray="5 5"
            label={{ value: `Warning ${warningThreshold}%`, position: 'right', fontSize: 10, fill: '#f59e0b' }}
          />
        )}
        {criticalThreshold !== undefined && (
          <ReferenceLine
            y={criticalThreshold}
            stroke="#ef4444"
            strokeDasharray="5 5"
            label={{ value: `Critical ${criticalThreshold}%`, position: 'right', fontSize: 10, fill: '#ef4444' }}
          />
        )}

        {/* Main data line */}
        {type === 'area' ? (
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            fill={`url(#gradient-${color.replace('#', '')})`}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2 }}
          />
        ) : (
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2 }}
          />
        )}

        {/* Max line (if showing) */}
        {showMax && (
          <Line
            type="monotone"
            dataKey="max"
            stroke={color}
            strokeWidth={1}
            strokeDasharray="3 3"
            dot={false}
            opacity={0.4}
          />
        )}

        {/* Secondary data */}
        {secondaryField && (
          <Line
            type="monotone"
            dataKey={secondaryField}
            stroke={secondaryColor}
            strokeWidth={1.5}
            dot={false}
            name={secondaryLabel || secondaryField}
          />
        )}
      </ChartComponent>
    </ResponsiveContainer>
  );
}
