'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, Mail, Settings } from 'lucide-react';

export default function AlertsTab({
  alerts,
  alertConfig,
}: {
  alerts: any;
  alertConfig: any[];
}) {
  return (
    <div className="space-y-4">
      {/* Alert History */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Alert History
          </CardTitle>
          <span className="text-xs text-gray-500">{alerts?.total || 0} total alerts</span>
        </CardHeader>
        <CardContent>
          {alerts?.alerts?.length > 0 ? (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {alerts.alerts.map((a: any) => (
                <div
                  key={a.id}
                  className={`p-3 rounded-lg border-l-4 ${
                    a.severity === 'critical'
                      ? 'border-l-red-500 bg-red-50'
                      : 'border-l-yellow-500 bg-yellow-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-bold uppercase px-1.5 py-0.5 rounded ${
                          a.severity === 'critical' ? 'bg-red-200 text-red-700' : 'bg-yellow-200 text-yellow-700'
                        }`}
                      >
                        {a.severity}
                      </span>
                      <span className="font-medium text-sm">{a.metric_name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {a.email_sent && <Mail className="w-3 h-3 text-blue-500" />}
                      <span className="text-xs text-gray-400">
                        {new Date(a.created_at).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-gray-600 mt-1">{a.message}</div>
                  <div className="text-[10px] text-gray-400 mt-1">
                    Value: {a.current_value?.toFixed(1)}% | Threshold: {a.threshold_value?.toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <div className="text-green-500 text-4xl mb-2">✓</div>
              <div className="text-gray-500">No alerts — all systems healthy</div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Alert Configuration */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Settings className="w-4 h-4" /> Email Alert Thresholds
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-gray-500">
                  <th className="pb-2 font-medium">Metric</th>
                  <th className="pb-2 font-medium">Warning</th>
                  <th className="pb-2 font-medium">Critical</th>
                  <th className="pb-2 font-medium">Email</th>
                  <th className="pb-2 font-medium">Cooldown</th>
                  <th className="pb-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {alertConfig?.map((c: any) => (
                  <tr key={c.id} className="border-b border-gray-50">
                    <td className="py-2 font-medium">{c.metric_name}</td>
                    <td className="py-2">{c.warning_threshold}%</td>
                    <td className="py-2">{c.critical_threshold}%</td>
                    <td className="py-2">
                      {c.email_alerts ? (
                        <Mail className="w-3.5 h-3.5 text-blue-500" />
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                    <td className="py-2 text-gray-500">{c.cooldown_minutes}m</td>
                    <td className="py-2">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          c.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {c.enabled ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
