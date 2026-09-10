'use client';

import { useState, useEffect, useCallback } from 'react';
import { History, Search, ChevronRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';
import InventoryNav from '@/components/restaurant-admin/InventoryNav';
import toast from 'react-hot-toast';
import { getList, fmtDate, AUDIT_MODELS, AuditEntry } from '@/lib/inventory';

const ACTION_STYLE: Record<string, string> = {
  create: 'bg-green-100 text-green-700',
  update: 'bg-amber-100 text-amber-700',
  delete: 'bg-red-100 text-red-700',
  access: 'bg-blue-100 text-blue-700',
};

export default function AuditPage() {
  useRequirePermission('inventoryAudit');

  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [modelFilter, setModelFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<AuditEntry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number | boolean> = {};
      if (modelFilter !== 'all') params.model = modelFilter;
      if (search.trim()) params.search = search.trim();
      setEntries(await getList<AuditEntry>('/api/v1/inventory/audit/', params));
    } catch (e: any) {
      toast.error(e.message || 'Failed to load audit trail');
    } finally {
      setLoading(false);
    }
  }, [modelFilter, search]);

  useEffect(() => { load(); }, [load]);

  const modelLabel = (m: string | null) =>
    AUDIT_MODELS.find(x => x.value === m)?.label ?? m ?? '—';

  const changeSummary = (e: AuditEntry) => {
    if (!e.changes) return null;
    const keys = Object.keys(e.changes);
    if (keys.length === 0) return null;
    const parts = keys.slice(0, 3).map(k => {
      const v = e.changes![k];
      return `${k}: ${JSON.stringify(v?.[1] ?? v?.[0] ?? '')}`;
    });
    return parts.join(', ') + (keys.length > 3 ? ` +${keys.length - 3} more` : '');
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      <InventoryNav />
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <History className="w-5 h-5 sm:w-6 sm:h-6" /> Audit Trail
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Every create / update / delete across inventory documents</p>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <p className="text-sm text-gray-500">{entries.length} entr{entries.length === 1 ? 'y' : 'ies'}</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search object…" className="pl-8 h-8 w-full sm:w-52 text-sm" />
              </div>
              <Select value={modelFilter} onValueChange={setModelFilter}>
                <SelectTrigger className="h-8 w-full sm:w-48 text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All models</SelectItem>
                  {AUDIT_MODELS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[860px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Time</TableHead>
                    <TableHead className="text-xs">User</TableHead>
                    <TableHead className="text-xs">Action</TableHead>
                    <TableHead className="text-xs">Model</TableHead>
                    <TableHead className="text-xs">Object</TableHead>
                    <TableHead className="text-xs">Changed Fields</TableHead>
                    <TableHead className="text-right text-xs">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center py-10 text-gray-400 text-sm">No audit entries found.</TableCell></TableRow>
                  ) : entries.map(e => (
                    <TableRow key={e.id} className="hover:bg-gray-50 transition">
                      <TableCell className="text-gray-600 text-xs whitespace-nowrap">{fmtDate(e.timestamp)}</TableCell>
                      <TableCell className="text-gray-700 text-sm">{e.actor_name || 'System'}</TableCell>
                      <TableCell>
                        <Badge className={`${ACTION_STYLE[e.action] ?? 'bg-gray-100 text-gray-600'} text-[10px] capitalize`}>{e.action}</Badge>
                      </TableCell>
                      <TableCell className="text-gray-600 text-sm">{modelLabel(e.model)}</TableCell>
                      <TableCell className="font-medium text-sm">{e.object_repr}</TableCell>
                      <TableCell className="text-gray-500 text-xs max-w-[220px] truncate">{changeSummary(e) || '—'}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="h-7 px-1 text-[#513012] hover:bg-[#513012]/10"
                          onClick={() => setDetail(e)} title="View details">
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!detail} onOpenChange={o => !o && setDetail(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Audit Entry</DialogTitle></DialogHeader>
          {detail && (
            <div className="space-y-2 text-sm">
              <p><span className="text-gray-500">Time:</span> {fmtDate(detail.timestamp)}</p>
              <p><span className="text-gray-500">User:</span> {detail.actor_name || 'System'}</p>
              <p><span className="text-gray-500">Action:</span> <Badge className={`${ACTION_STYLE[detail.action] ?? 'bg-gray-100 text-gray-600'} text-[10px] capitalize`}>{detail.action}</Badge></p>
              <p><span className="text-gray-500">Model:</span> {modelLabel(detail.model)}</p>
              <p><span className="text-gray-500">Object:</span> {detail.object_repr} <span className="text-gray-400 text-xs">(id {detail.object_pk})</span></p>
              <div>
                <p className="text-gray-500 mb-1">Changed fields:</p>
                {detail.changes && Object.keys(detail.changes).length > 0 ? (
                  <div className="bg-gray-50 rounded-lg p-3 space-y-1.5 max-h-64 overflow-y-auto">
                    {Object.entries(detail.changes).map(([field, [oldV, newV]]) => (
                      <div key={field} className="text-xs">
                        <span className="font-semibold text-gray-700">{field}</span>
                        <div className="flex gap-2">
                          <span className="text-red-600 line-through">{oldV === undefined || oldV === null ? '—' : String(oldV)}</span>
                          <span className="text-gray-400">→</span>
                          <span className="text-green-700">{newV === undefined || newV === null ? '—' : String(newV)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-400 text-xs">No field-level changes recorded.</p>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetail(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}