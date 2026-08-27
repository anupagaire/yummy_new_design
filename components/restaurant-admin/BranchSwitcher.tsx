'use client';

import { useState, useEffect, useCallback } from 'react';
import { ChevronDown, MapPin, Building2, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { fetchBranches, planSupportsBranches, type Branch } from '@/lib/branches';

/**
 * Branch switcher dropdown shown in the admin top bar.
 *
 * - Brand owner: dropdown of branches + "All (Brand)" option
 * - Branch manager/staff: locked badge showing their branch name
 * - Free plans: not rendered at all
 */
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
export default function BranchSwitcher() {
  const { profile, isBrandOwner, branchId, setBranchId } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchesEnabled, setBranchesEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
const [error, setError] = useState('');
 const load = useCallback(async () => {
  if (!profile?.restaurant) return;
  setLoading(true);
  setError('');
  try {
    const enabled = await planSupportsBranches();
    setBranchesEnabled(enabled);
    if (enabled) {
      const list = await fetchBranches();
      setBranches(list);
    }
  } catch (err) {
    setError(getErrorMessage(err));
    console.error('Failed to load branches:', err);
  } finally {
    setLoading(false);
  }
}, [profile?.restaurant]);

  useEffect(() => {
    load();
  }, [load]);

  // Don't render anything when branches aren't supported or loading is still happening
// Don't render anything when branches aren't supported or loading is still happening
if (loading || !branchesEnabled) return null;

// If there's an error, show a minimal indicator
if (error) {
  return (
    <div className="relative">
      <button
        onClick={() => setError('')}
        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-300 bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
        title={error}
      >
        <span>⚠️</span>
        <span className="max-w-[100px] truncate">Error loading branches</span>
      </button>
      {/* Show error as tooltip on hover - optional */}
      {error && (
        <div className="absolute bottom-full left-0 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg shadow-lg max-w-xs z-50">
          {error}
        </div>
      )}
    </div>
  );
}
  // Brand owner: dropdown with branches + "All (Brand)" option
  if (isBrandOwner) {
    return (
      <div className="relative">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-primary/20 bg-primary/5 text-primary hover:bg-primary/10 transition-colors"
        >
          <Building2 className="w-3.5 h-3.5" />
          <span className="max-w-[120px] truncate">
            {branchId
              ? branches.find((b) => b.id === branchId)?.name ?? 'Branch'
              : 'All (Brand)'}
          </span>
          <ChevronDown className="w-3 h-3" />
        </button>

        {open && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-primary/10 py-1 z-50 max-h-64 overflow-y-auto">
              {/* "All (Brand)" option */}
              <button
                onClick={() => {
                  setBranchId(null);
                  setOpen(false);
                  window.location.reload();
                }}
                className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-primary/5 transition-colors"
              >
                <Building2 className="w-4 h-4 text-primary/60" />
                <span className="flex-1 truncate font-medium">All (Brand)</span>
                {branchId === null && <Check className="w-4 h-4 text-primary" />}
              </button>

              {branches.length > 1 && (
                <div className="border-t border-gray-100 my-1" />
              )}

              {branches.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    setBranchId(b.id);
                    setOpen(false);
                    window.location.reload();
                  }}
                  className="w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-primary/5 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-primary/60 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate font-medium">{b.name}</p>
                    <p className="truncate text-xs text-gray-400">{b.city}</p>
                  </div>
                  {branchId === b.id && <Check className="w-4 h-4 text-primary shrink-0" />}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  // Branch manager/staff: locked badge showing their branch name
  const myBranch = branches.find((b) => b.id === profile?.restaurant);
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-primary/20 bg-primary/5 text-primary">
      <MapPin className="w-3.5 h-3.5" />
      <span className="max-w-[140px] truncate">
        {myBranch?.name ?? 'My Branch'}
      </span>
    </div>
  );
}
