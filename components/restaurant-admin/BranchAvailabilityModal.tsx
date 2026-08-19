'use client';

import { useState, useEffect, useCallback } from 'react';
import { X, MapPin, Loader2, ToggleLeft, ToggleRight } from 'lucide-react';
import {
  fetchBranches,
  fetchBranchAvailability,
  setBranchAvailability,
  type Branch,
  type BranchAvailability,
} from '@/lib/branches';

interface Props {
  menuId: number;
  menuName: string;
  onClose: () => void;
}

/**
 * Modal for toggling a menu item's availability at each branch.
 * Only visible to brand owners on Enterprise plans.
 *
 * Default: item is available at all branches (no availability row = available).
 * When toggled off, a MenuBranchAvailability row with is_available=False is created.
 * When toggled back on, the row is updated to is_available=True (or deleted — we keep it as True for consistency).
 */
export default function BranchAvailabilityModal({ menuId, menuName, onClose }: Props) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [availability, setAvailability] = useState<Map<number, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [branchList, availList] = await Promise.all([
        fetchBranches(),
        fetchBranchAvailability(menuId),
      ]);
      setBranches(branchList);
      // Build a map: branch_id → is_available.  Missing entries = available (default).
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
  }, [menuId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (branchId: number) => {
    // Current state: if not in the map, it's available (true).  Toggle to opposite.
    const currentAvailable = availability.get(branchId) ?? true;
    const newAvailable = !currentAvailable;
    setSaving(branchId);
    try {
      await setBranchAvailability(menuId, branchId, newAvailable);
      setAvailability((prev) => {
        const next = new Map(prev);
        next.set(branchId, newAvailable);
        return next;
      });
    } catch {
      // silently fail — toggle reverts visually on next load
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-y-auto z-10">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <div>
            <h2 className="text-lg font-bold text-primary">Branch Availability</h2>
            <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[280px]">{menuName}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-4">
          <p className="text-xs text-gray-500 mb-3">
            Toggle off to hide this item at a specific branch. By default, items are available at all branches.
          </p>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 text-primary animate-spin" />
            </div>
          ) : branches.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">No branches found.</p>
          ) : (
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
          )}
        </div>
      </div>
    </div>
  );
}
