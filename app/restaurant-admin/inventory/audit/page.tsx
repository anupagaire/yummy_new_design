'use client';

import { useState, useEffect, useCallback } from 'react';
import { History, Search, ChevronRight, ChevronLeft, User, Clock, FileText, Tag, Hash } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useRequirePermission } from '@/hooks/usePermission';

import toast from 'react-hot-toast';
import { getList, fmtDate, AUDIT_MODELS, AuditEntry } from '@/lib/inventory';

const ACTION_STYLE: Record<string, string> = {
  create: 'bg-green-100 text-green-700',
  update: 'bg-amber-100 text-amber-700',
  delete: 'bg-red-100 text-red-700',
  access: 'bg-blue-100 text-blue-700',
};

const PAGE_SIZE = 30;

export default function AuditPage() {
  useRequirePermission('inventoryAudit');

  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [modelFilter, setModelFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<AuditEntry | null>(null);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number | boolean> = {
        page,
        page_size: PAGE_SIZE,
      };
      if (modelFilter !== 'all') params.model = modelFilter;
      if (search.trim()) params.search = search.trim();
      const data = await getList<AuditEntry>('/api/v1/inventory/audit/', params);
      setEntries(data);
      // Support both paginated and non-paginated responses
      const anyData = data as any;
      setTotalCount(anyData?.count ?? data.length ?? 0);
    } catch (e: any) {
      toast.error(e.message || 'Failed to load audit trail');
    } finally {
      setLoading(false);
    }
  }, [modelFilter, search, page]);

  useEffect(() => { load(); }, [load]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [modelFilter, search]);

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

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, totalCount);

  const goToPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Generate page numbers with ellipsis
  const pageNumbers = (() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push('...');
      for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
        pages.push(i);
      }
      if (page < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  })();

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <History className="w-5 h-5 sm:w-6 sm:h-6" /> Audit Trail
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm mt-0.5">
          Every create / update / delete across inventory documents
        </p>
      </div>

      <Card>
        <CardContent className="p-3 sm:p-4 md:p-6">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <p className="text-xs sm:text-sm text-gray-500 order-2 sm:order-1">
              {totalCount} entr{totalCount === 1 ? 'y' : 'ies'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 order-1 sm:order-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
                <Input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search object…"
                  className="pl-8 h-9 w-full sm:w-52 text-sm"
                />
              </div>
              <Select value={modelFilter} onValueChange={setModelFilter}>
                <SelectTrigger className="h-9 w-full sm:w-48 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All models</SelectItem>
                  {AUDIT_MODELS.map(m => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Loading */}
          {loading ? (
            <div className="space-y-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-20 w-full sm:h-12 rounded-lg" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-16 text-gray-400 text-sm">
              No audit entries found.
            </div>
          ) : (
            <>
              {/* MOBILE: Card View */}
              <div className="md:hidden space-y-3">
                {entries.map(e => (
                  <button
                    key={e.id}
                    onClick={() => setDetail(e)}
                    className="w-full text-left bg-white border border-gray-100 rounded-xl p-3.5 hover:border-[#513012]/30 hover:shadow-sm transition-all active:scale-[0.99]"
                  >
                    {/* Top row: Action + Time */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <Badge className={`${ACTION_STYLE[e.action] ?? 'bg-gray-100 text-gray-600'} text-[10px] capitalize`}>
                        {e.action}
                      </Badge>
                      <span className="text-[10px] text-gray-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {fmtDate(e.timestamp)}
                      </span>
                    </div>

                    {/* Object name */}
                    <p className="font-semibold text-sm text-gray-800 truncate mb-1.5">
                      {e.object_repr}
                    </p>

                    {/* Meta row */}
                    <div className="flex items-center gap-3 text-[11px] text-gray-500 mb-2">
                      <span className="flex items-center gap-1 truncate">
                        <User className="w-3 h-3 shrink-0" />
                        <span className="truncate">{e.actor_name || 'System'}</span>
                      </span>
                      <span className="flex items-center gap-1 truncate">
                        <Tag className="w-3 h-3 shrink-0" />
                        <span className="truncate">{modelLabel(e.model)}</span>
                      </span>
                    </div>

                    {/* Change summary */}
                    {changeSummary(e) && (
                      <div className="flex items-start gap-1.5 text-[11px] text-gray-500 bg-gray-50 rounded-lg px-2.5 py-1.5">
                        <FileText className="w-3 h-3 shrink-0 mt-0.5" />
                        <span className="line-clamp-2 break-all">{changeSummary(e)}</span>
                      </div>
                    )}

                    {/* Chevron hint */}
                    <div className="flex items-center justify-end mt-1.5 text-white text-[10px]">
                      <span>Tap for details</span>
                      <ChevronRight className="w-3 h-3" />
                    </div>
                  </button>
                ))}
              </div>

              {/* DESKTOP: Table View */}
              <div className="hidden md:block overflow-x-auto">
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
                    {entries.map(e => (
                      <TableRow key={e.id} className="hover:bg-gray-50 transition">
                        <TableCell className="text-gray-600 text-xs whitespace-nowrap">
                          {fmtDate(e.timestamp)}
                        </TableCell>
                        <TableCell className="text-gray-700 text-sm">
                          {e.actor_name || 'System'}
                        </TableCell>
                        <TableCell>
                          <Badge className={`${ACTION_STYLE[e.action] ?? 'bg-gray-100 text-gray-600'} text-[10px] capitalize`}>
                            {e.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-gray-600 text-sm">
                          {modelLabel(e.model)}
                        </TableCell>
                        <TableCell className="font-medium text-sm">
                          {e.object_repr}
                        </TableCell>
                        <TableCell className="text-gray-500 text-xs max-w-[220px] truncate">
                          {changeSummary(e) || '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-1 text-[#513012] hover:bg-[#513012]/10"
                            onClick={() => setDetail(e)}
                            title="View details"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* PAGINATION */}
              {totalPages > 1 && (
                <div className="mt-5 pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <p className="text-xs text-gray-500 order-2 sm:order-1">
                    Showing <span className="font-medium text-gray-700">{rangeStart}–{rangeEnd}</span> of{' '}
                    <span className="font-medium text-gray-700">{totalCount}</span>
                  </p>

                  <div className="flex items-center gap-1 order-1 sm:order-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 sm:px-3 text-xs"
                      disabled={page === 1}
                      onClick={() => goToPage(page - 1)}
                    >
                      <ChevronLeft className="h-3.5 w-3.5 sm:mr-1" />
                      <span className="hidden sm:inline">Prev</span>
                    </Button>

                    <div className="flex items-center gap-1">
                      {pageNumbers.map((p, i) =>
                        typeof p === 'number' ? (
                          <Button
                            key={i}
                            variant={p === page ? 'default' : 'outline'}
                            size="sm"
                            className={`h-8 w-8 p-0 text-xs ${
                              p === page
                                ? 'bg-[#513012] hover:bg-[#3f250e] text-white'
                                : 'text-gray-600'
                            }`}
                            onClick={() => goToPage(p)}
                          >
                            {p}
                          </Button>
                        ) : (
                          <span key={i} className="px-1 text-gray-400 text-xs">
                            {p}
                          </span>
                        )
                      )}
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 sm:px-3 text-xs"
                      disabled={page === totalPages}
                      onClick={() => goToPage(page + 1)}
                    >
                      <span className="hidden sm:inline">Next</span>
                      <ChevronRight className="h-3.5 w-3.5 sm:ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* DETAIL DIALOG */}
      <Dialog open={!!detail} onOpenChange={o => !o && setDetail(null)}>
        <DialogContent aria-describedby={undefined} className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Audit Entry</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Time</p>
                  <p className="text-gray-700 text-sm">{fmtDate(detail.timestamp)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">User</p>
                  <p className="text-gray-700 text-sm">{detail.actor_name || 'System'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Action</p>
                  <Badge className={`${ACTION_STYLE[detail.action] ?? 'bg-gray-100 text-gray-600'} text-[10px] capitalize`}>
                    {detail.action}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-0.5">Model</p>
                  <p className="text-gray-700 text-sm">{modelLabel(detail.model)}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100">
                <p className="text-xs text-gray-400 mb-1">Object</p>
                <p className="text-gray-700 text-sm font-medium break-all">
                  {detail.object_repr}
                </p>
                <p className="text-gray-400 text-xs mt-0.5 flex items-center gap-1">
                  <Hash className="w-3 h-3" /> id {detail.object_pk}
                </p>
              </div>

              <div className="pt-2 border-t border-gray-100">
                <p className="text-xs text-gray-400 mb-2">Changed fields</p>
                {detail.changes && Object.keys(detail.changes).length > 0 ? (
                  <div className="bg-gray-50 rounded-lg p-3 space-y-2 max-h-64 overflow-y-auto">
                    {Object.entries(detail.changes).map(([field, [oldV, newV]]) => (
                      <div key={field} className="text-xs">
                        <span className="font-semibold text-gray-700">{field}</span>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="text-red-600 line-through break-all">
                            {oldV === undefined || oldV === null ? '—' : String(oldV)}
                          </span>
                          <span className="text-gray-400">→</span>
                          <span className="text-green-700 break-all">
                            {newV === undefined || newV === null ? '—' : String(newV)}
                          </span>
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