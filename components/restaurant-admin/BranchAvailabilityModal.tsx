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
import Modal from '@/components/ui/Modal';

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

// Helper to extract clean error message
function getErrorMessage(err: any): string {
  if (!err) return 'Something went wrong. Please try again.';
  if (typeof err === 'string') return err;
  if (err.detail) return err.detail;
  if (err.message) return err.message;
  if (err.error) return err.error;
  if (err.errors) {
    const errorMessages = Object.values(err.errors).flat();
    if (errorMessages.length > 0) return errorMessages.join(', ');
  }
  if (err.non_field_errors) {
    return Array.isArray(err.non_field_errors) 
      ? err.non_field_errors.join('. ') 
      : err.non_field_errors;
  }
  // Field errors
  for (const [key, value] of Object.entries(err)) {
    if (['detail', 'message', 'error', 'errors', 'non_field_errors'].includes(key)) continue;
    if (Array.isArray(value)) return `${key}: ${value.join(', ')}`;
    if (typeof value === 'string') return `${key}: ${value}`;
    if (typeof value === 'object' && value !== null) {
      const nested = getErrorMessage(value);
      if (nested) return nested;
    }
  }
  return 'Something went wrong. Please try again.';
}
export default function BranchAvailabilityModal({ menuId, menuName, brandId, onClose }: Props) {
  const [brand, setBrand] = useState<BrandInfo | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [availability, setAvailability] = useState<Map<number, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');


  const load = useCallback(async () => {
  setLoading(true);
  setError('');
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
  } catch (err) {
    setError(getErrorMessage(err));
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
  setError('');
  try {
    await setBranchAvailability(menuId, locationId, newAvailable);
    setAvailability((prev) => {
      const next = new Map(prev);
      next.set(locationId, newAvailable);
      return next;
    });
  } catch (err) {
    setError(getErrorMessage(err));
    // Reload to revert visually
    await load();
  } finally {
    setSaving(null);
  }
};

  const brandAvailable = availability.get(brandId) ?? true;
  const isBrandSaving = saving === brandId;

  return (
    <Modal
      isOpen
      onClose={onClose}
      labelledBy="branch-availability-title"
      closeOnBackdrop
      backdropStyle={{ backdropFilter: 'blur(4px)' }}
      className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-y-auto"
    >
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <div>
            <h2 id="branch-availability-title" className="text-lg font-bold text-primary">Availability</h2>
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
    {/* error display - add this right after the div starts */}
    {error && (
      <div className="animate-in slide-in-from-top-2 duration-300 mb-4">
        <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0">
              <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
            <p className="flex-1 text-sm font-medium text-red-800">{error}</p>
            <button 
              onClick={() => setError('')}
              className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
            >
              <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    )}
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
    </Modal>
  );
}
