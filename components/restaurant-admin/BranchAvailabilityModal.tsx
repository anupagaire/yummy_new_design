'use client';

import { useState, useEffect, useCallback } from 'react';
import { X, MapPin, Store, Loader2, ToggleLeft, ToggleRight } from 'lucide-react';
import {
  fetchBranches,
  fetchBranchAvailability,
  setBranchAvailability,
  type Branch,
  type BranchAvailability,
} from '@/lib/branches';
import { apiFetch } from '@/lib/api';

interface Props {
  menuId: number;
  menuName: string;
  brandId: number;
  onClose: () => void;
}

interface BrandInfo {
  id: number;
  name: string;
  city: string;
}

/**
 * Modal for toggling a menu item's availability at the brand level and per branch.
 * Only visible to brand owners on Enterprise plans.
 *
 * Default: item is available everywhere (no availability row = available).
 * Brand toggle: controls visibility on the brand's main page only.
 * Branch toggle: controls visibility at that branch's QR menu only.
 */
export default function BranchAvailabilityModal({ menuId, menuName, brandId, onClose }: Props) {
  const [brand, setBrand] = useState<BrandInfo | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [availability, setAvailability] = useState<Map<number, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [branchList, availList, brandRes] = await Promise.all([
        fetchBranches(),
        fetchBranchAvailability(menuId),
        apiFetch(`/api/v1/restaurant/${brandId}/`).then((r) => r.ok ? r.json() : null),
      ]);
      setBrand(brandRes);
      setBranches(branchList);
      // Build a map: location_id → is_available.  Missing entries = available (default).
      const map = new Map<number, boolean>();
      for (const a of availList) {
        map.set(a.branch, a.is_available);
      }
      setAvailability(map);
    } catch {
      // silently fail
    } finally {
      setLoading(false);
    }
  }, [menuId, brandId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (locationId: number) => {
    // Current state: if not in the map, it's available (true).  Toggle to opposite.
    const currentAvailable = availability.get(locationId) ?? true;
    const newAvailable = !currentAvailable;
    setSaving(locationId);
    try {
      await setBranchAvailability(menuId, locationId, newAvailable);
      setAvailability((prev) => {
        const next = new Map(prev);
        next.set(locationId, newAvailable);
        return next;
      });
    } catch {
      // silently fail — toggle reverts visually on next load
    } finally {
      setSaving(null);
    }
  };

  const brandAvailable = availability.get(brandId) ?? true;
  const isBrandSaving = saving === brandId;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-y-auto z-10">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <div>
            <h2 className="text-lg font-bold text-primary">Availability</h2>
            <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[280px]">{menuName}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            </div>
          ) : (
            <div className="space-y-3">
              {/* Brand-level toggle */}
              {brand && (
                <>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Brand Page</p>
                  <div
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-primary/5 border border-primary/10"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Store className="w-4 h-4 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-primary truncate">{brand.name}</p>
                        <p className="text-xs text-gray-400 truncate">{brand.city} — Brand main page</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggle(brandId)}
                      disabled={isBrandSaving}
                      className="shrink-0 ml-2"
                    >
                      {isBrandSaving ? (
                        <Loader2 className="w-5 h-5 text-gray-300 animate-spin" />
                      ) : brandAvailable ? (
                        <ToggleRight className="w-7 h-7 text-green-500" />
                      ) : (
                        <ToggleLeft className="w-7 h-7 text-gray-300" />
                      )}
                    </button>
                  </div>
                </>
              )}

              {/* Branch-level toggles */}
              {branches.length > 0 && (
                <>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider pt-2">Branches</p>
                  <p className="text-xs text-gray-400 -mt-1">
                    Toggle off to hide this item at a specific branch. Each branch is independent.
                  </p>
                  <div className="space-y-1">
                    {branches.map((branch) => {
                      const isAvailable = availability.get(branch.id) ?? true;
                      const isSaving = saving === branch.id;
                      return (
                        <div
                          key={branch.id}
                          className="flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-gray-50 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MapPin className="w-4 h-4 text-primary/50 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-primary truncate">{branch.name}</p>
                              <p className="text-xs text-gray-400 truncate">{branch.city}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => handleToggle(branch.id)}
                            disabled={isSaving}
                            className="shrink-0 ml-2"
                          >
                            {isSaving ? (
                              <Loader2 className="w-5 h-5 text-gray-300 animate-spin" />
                            ) : isAvailable ? (
                              <ToggleRight className="w-7 h-7 text-green-500" />
                            ) : (
                              <ToggleLeft className="w-7 h-7 text-gray-300" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
