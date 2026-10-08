'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertTriangle, Loader2, RefreshCw, Search, Store, Trash2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import Swal from 'sweetalert2';

const Toast = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  timer: 2500,
  timerProgressBar: true,
  didOpen: (t) => {
    t.addEventListener('mouseenter', Swal.stopTimer);
    t.addEventListener('mouseleave', Swal.resumeTimer);
  },
});

interface RestaurantRow {
  id: number;
  name: string;
  city?: string;
  address?: string;
  venue_type?: 'restaurant' | 'hotel' | string;
  status?: boolean;
  created_on?: string;
  custom_domain?: string | null;
}

/** Pull the most useful message out of a DRF error body. */
function readError(data: unknown): string {
  const asText = (v: unknown): string | null => {
    if (typeof v === 'string') return v;
    if (Array.isArray(v) && v.length) return String(v[0]);
    return null;
  };
  if (data && typeof data === 'object') {
    const body = data as Record<string, unknown>;
    const nested = body.errors as Record<string, unknown> | undefined;
    return (
      asText(body.confirm_name) ??
      asText(body.detail) ??
      asText(nested?.detail) ??
      asText(body.message) ??
      'Failed to delete restaurant.'
    );
  }
  return 'Failed to delete restaurant.';
}

export default function RestaurantsPage() {
  const [rows, setRows] = useState<RestaurantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Deletion flow
  const [target, setTarget] = useState<RestaurantRow | null>(null);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/v1/restaurant/?page_size=200&ordering=name');
      if (!res.ok) throw new Error('Failed to load restaurants');
      const data = await res.json();
      const list: RestaurantRow[] = Array.isArray(data) ? data : data?.results ?? [];
      setRows(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load restaurants');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(
      (r) =>
        r.name.toLowerCase().includes(term) ||
        (r.city ?? '').toLowerCase().includes(term) ||
        (r.address ?? '').toLowerCase().includes(term),
    );
  }, [rows, search]);

  const openDelete = (row: RestaurantRow) => {
    setTarget(row);
    setTyped('');
  };

  const closeDelete = () => {
    setTarget(null);
    setTyped('');
  };

  const confirmDelete = async () => {
    if (!target || typed !== target.name) return;
    setDeleting(true);
    try {
      const res = await apiFetch(`/api/v1/restaurant/${target.id}/hard-delete/`, {
        method: 'POST',
        body: JSON.stringify({ confirm_name: typed }),
      });

      if (res.status === 204 || res.status === 200) {
        const deletedId = target.id;
        setRows((prev) => prev.filter((r) => r.id !== deletedId));
        closeDelete();
        Toast.fire({ icon: 'success', title: 'Restaurant permanently deleted' });
      } else {
        const data = await res.json().catch(() => ({}));
        Toast.fire({ icon: 'error', title: readError(data) });
      }
    } catch (err) {
      console.error(err);
      Toast.fire({ icon: 'error', title: 'Network error while deleting' });
    } finally {
      setDeleting(false);
    }
  };

  const exactMatch = !!target && typed === target.name;

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Store className="w-6 h-6 text-primary" />
            Restaurants
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Every restaurant on the platform. Deleting a restaurant is permanent and removes
            its menu, orders, QR codes, reviews, subscriptions, inventory and user accounts.
          </p>
        </div>
        <Button variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, city or address"
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <div className="flex items-center gap-2 text-sm text-red-600 py-8 justify-center">
              <AlertTriangle className="w-4 h-4" />
              {error}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center text-sm text-gray-500 py-10">
              No restaurants found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>City</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {row.name}
                          <span className="text-xs text-gray-400">#{row.id}</span>
                        </div>
                        {row.custom_domain && (
                          <span className="text-xs text-gray-400">{row.custom_domain}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {row.city || '—'}
                      </TableCell>
                      <TableCell className="text-sm capitalize text-gray-600">
                        {row.venue_type || 'restaurant'}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            row.status
                              ? 'bg-green-50 text-green-700'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {row.status ? 'Active' : 'Inactive'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => openDelete(row)}
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" />
                          Delete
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

      <Dialog open={!!target} onOpenChange={(open) => { if (!open && !deleting) closeDelete(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5" />
              Delete restaurant permanently
            </DialogTitle>
            <DialogDescription>
              This permanently deletes{' '}
              {/* select-none so the name cannot be copied out of the page */}
              <span className="font-semibold text-gray-900 select-none">
                {target?.name}
              </span>{' '}
              and everything it owns — menu, orders, QR codes, reviews, subscriptions,
              inventory and its user accounts. This cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="confirm-name" className="text-sm font-medium">
              Type the restaurant name exactly to confirm
            </Label>
            <Input
              id="confirm-name"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onPaste={(e) => e.preventDefault()}
              onCopy={(e) => e.preventDefault()}
              onCut={(e) => e.preventDefault()}
              onDrop={(e) => e.preventDefault()}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Type the name here"
              disabled={deleting}
            />
            <p className="text-xs text-gray-500">
              Copy &amp; paste is disabled — type it manually. The button unlocks only on an
              exact, case-sensitive match.
            </p>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeDelete} disabled={deleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={!exactMatch || deleting}
            >
              {deleting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-2" />
              )}
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
