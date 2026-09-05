'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  X,
  Loader2,
  AlertTriangle,
 MapPin,
  AlertCircle,
  Store,
  Hotel,
 
} from 'lucide-react';
import dynamic from 'next/dynamic';
import { getErrorMessage } from '@/lib/errors';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import {
  fetchBranches,
  createBranch,
  updateBranch,
  deactivateBranch,
  activateBranch,
  deleteBranch,
  planSupportsBranches,
  type Branch,
} from '@/lib/branches';
import SubscriptionGuard from '@/components/restaurant-admin/SubscriptionGuard';
import { Skeleton } from '@/components/ui/skeleton';
const InteractiveLocationPicker = dynamic(
  () => import('@/components/restaurant-admin/InteractiveLocationPicker'),
  { 
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-[300px] bg-gray-50 rounded-xl border border-gray-200">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    )
  }
);

// ─── Branch Form ─────────────────────────────────────────────────────────────

interface BranchFormData {
  name: string;
  address: string;
  city: string;
  zip: string;
  latitude: string;
  longitude: string;
  table_count: string;
  venue_type: 'restaurant' | 'hotel';
}

const EMPTY_FORM: BranchFormData = {
  name: '',
  address: '',
  city: '',
  zip: '',
  latitude: '',
  longitude: '',
  table_count: '',
  venue_type: 'restaurant',
};

function BranchFormModal({
  branch,
  onClose,
  onSaved,
}: {
  branch: Branch | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<BranchFormData>(
    branch
      ? {
          name: branch.name,
          address: branch.address,
          city: branch.city,
          zip: branch.zip || '',
          latitude: branch.latitude?.toString() || '',
          longitude: branch.longitude?.toString() || '',
          table_count: branch.table_count?.toString() || '',
          venue_type: branch.venue_type,
        }
      : EMPTY_FORM,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // ✅ Handle location selection from map
  const handleLocationSelect = (lat: number, lng: number) => {
    // Format to 6 decimal places
    const formattedLat = lat.toFixed(6);
    const formattedLng = lng.toFixed(6);
    
    setForm({
      ...form,
      latitude: formattedLat,
      longitude: formattedLng,
    });
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const body: Record<string, any> = {
      name: form.name,
      address: form.address,
      city: form.city,
      zip: form.zip || undefined,
      latitude: form.latitude ? parseFloat(form.latitude) : null,
      longitude: form.longitude ? parseFloat(form.longitude) : null,
      table_count: form.table_count ? parseInt(form.table_count) : null,
      venue_type: form.venue_type,
    };

   try {
    if (branch) {
      await updateBranch(branch.id, body);
    } else {
      await createBranch(body as any);
    }
    onSaved();
  } catch (err: any) {
  // Try to extract error message from nested errors object
  let errorMsg = 'Failed to save branch';
  if (err?.errors) {
    // Check if errors has nested field like { branches: "message" }
    const firstField = Object.values(err.errors)[0];
    if (typeof firstField === 'object' && firstField !== null) {
      const nestedValue = Object.values(firstField)[0];
      if (typeof nestedValue === 'string') {
        errorMsg = nestedValue;
      } else if (Array.isArray(nestedValue) && nestedValue.length > 0) {
        errorMsg = nestedValue[0];
      }
    } else if (typeof firstField === 'string') {
      errorMsg = firstField;
    } else if (Array.isArray(firstField)) {
      errorMsg = firstField[0] || 'Failed to save branch';
    }
  } else if (err?.message) {
    errorMsg = err.message;
  } else if (typeof err === 'string') {
    errorMsg = err;
  }
  setError(errorMsg);
} finally {
    setSaving(false);
  }
};

return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto z-10">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between rounded-t-2xl">
          <h2 className="text-base sm:text-lg font-bold text-[#513012]">
            {branch ? 'Edit Branch' : 'Create Branch'}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3 sm:space-y-4">
         {error && (
  <div className="animate-in slide-in-from-top-2 duration-300">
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
          onClick={() => setError(null)}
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

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Branch Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40"
              placeholder="e.g. Downtown Branch"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Address *</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40"
              placeholder="Full street address"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">City *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40"
                placeholder="City"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">ZIP Code</label>
              <input
                type="text"
                value={form.zip}
                onChange={(e) => setForm({ ...form, zip: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40"
                placeholder="Optional"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Venue Type</label>
              <select
                value={form.venue_type}
                onChange={(e) => setForm({ ...form, venue_type: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40"
              >
                <option value="restaurant">Restaurant</option>
                <option value="hotel">Hotel</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">
                {form.venue_type === 'hotel' ? 'Room Count' : 'Table Count'}
              </label>
              <input
                type="number"
                min="0"
                value={form.table_count}
                onChange={(e) => setForm({ ...form, table_count: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#513012]/20 focus:border-[#513012]/40"
                placeholder="Optional"
              />
            </div>
          </div>
<div>
            <label className="block text-xs font-semibold text-gray-500 mb-1.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Branch Location
            </label>
            <p className="text-[10px] text-gray-400 mb-2">
              Click on the map or drag the pin to set your branch location
            </p>
            
            <div className="rounded-xl overflow-hidden border border-gray-200">
              <InteractiveLocationPicker
                latitude={form.latitude || null}
                longitude={form.longitude || null}
                onLocationSelect={handleLocationSelect}
                address={form.address}
                restaurantName={form.name}
              />
            </div>

            {/* Show coordinates if selected */}
            {form.latitude && form.longitude && (
              <div className="mt-2 bg-blue-50 rounded-lg px-3 py-2 flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                <span className="text-xs text-gray-600">
                  📍 {parseFloat(form.latitude).toFixed(6)}, {parseFloat(form.longitude).toFixed(6)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#513012] rounded-xl hover:bg-[#3f250e] transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {branch ? 'Save Changes' : 'Create Branch'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Delete Confirmation Modal ────────────────────────────────────────────────

function DeleteBranchModal({
  branch,
  onClose,
  onDeleted,
}: {
  branch: Branch;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [typedName, setTypedName] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = typedName === branch.name;

 const handleDelete = async () => {
  if (!matches) return;
  setDeleting(true);
  setError(null);
  try {
    await deleteBranch(branch.id, branch.name);
    onDeleted();
  } catch (err: any) {
    setError(getErrorMessage(err) || 'Failed to delete branch');
  } finally {
    setDeleting(false);
  }
};  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md z-10 overflow-hidden">
        <div className="bg-red-50 px-4 sm:px-6 py-3 sm:py-4 flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
            <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-red-600" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-red-700">Delete Branch</h2>
            <p className="text-[10px] sm:text-xs text-red-500">This action cannot be undone</p>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm text-red-700">
            <p className="font-semibold mb-1">This will permanently delete:</p>
            <ul className="list-disc list-inside space-y-0.5 text-red-600 text-[11px] sm:text-xs">
              <li>All menu items and categories</li>
              <li>All orders and order history</li>
              <li>All QR codes and table/room definitions</li>
              <li>All photos, reviews, and branch settings</li>
            </ul>
          </div>

          <p className="text-xs sm:text-sm text-gray-600">
            Type the branch name <span className="font-mono font-bold text-gray-900">{branch.name}</span> to confirm:
          </p>

          <input
            type="text"
            value={typedName}
            onChange={(e) => { setTypedName(e.target.value); setError(null); }}
            placeholder={branch.name}
            className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-300 focus:border-red-400 font-mono"
            autoFocus
          />

         {error && (
  <div className="animate-in slide-in-from-top-2 duration-300">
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
          onClick={() => setError(null)}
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

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={!matches || deleting}
              className="px-5 py-2 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
              Permanently Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Branch Card Component ───────────────────────────────────────────────────

function BranchCard({
  branch,
  onEdit,
  onDeactivate,
  onActivate,
  onDelete,
  deactivating,
  activating,
  isBrandOwner,
}: {
  branch: Branch;
  onEdit: (branch: Branch) => void;
  onDeactivate: (branch: Branch) => void;
  onActivate: (branch: Branch) => void;
  onDelete: (branch: Branch) => void;
  deactivating: number | null;
  activating: number | null;
  isBrandOwner: boolean;
}) {
  const isActive = branch.status;

  return (
    <div
      className={`bg-white rounded-xl sm:rounded-2xl border p-4 sm:p-5 transition-all hover:shadow-md ${
        isActive ? 'border-[#513012]/10' : 'border-gray-200 opacity-60'
      }`}
    >
      <div className="flex items-start justify-between mb-2 sm:mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#513012]/10 flex items-center justify-center shrink-0">
            {branch.venue_type === 'hotel' ? (
              <Hotel className="w-4 h-4 sm:w-5 sm:h-5 text-[#513012]" />
            ) : (
              <Store className="w-4 h-4 sm:w-5 sm:h-5 text-[#513012]" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-sm sm:text-base text-[#513012] truncate">{branch.name}</h3>
            <p className="text-[10px] sm:text-xs text-gray-400 truncate">{branch.city}</p>
          </div>
        </div>
        {!isActive && (
          <span className="px-2 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider bg-gray-100 text-gray-500 rounded-full shrink-0">
            Inactive
          </span>
        )}
      </div>

      <p className="text-xs text-gray-500 mb-3 sm:mb-4 line-clamp-2">{branch.address}</p>

      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-gray-400 mb-3 sm:mb-4">
        {branch.table_count != null && (
          <span className="flex items-center gap-0.5 sm:gap-1">
            <span className="font-medium text-gray-600">{branch.table_count}</span>
            {branch.venue_type === 'hotel' ? 'rooms' : 'tables'}
          </span>
        )}
        <span className="w-1 h-1 rounded-full bg-gray-300" />
        <span className="capitalize">{branch.venue_type}</span>
        {branch.latitude != null && (
          <>
            <span className="w-1 h-1 rounded-full bg-gray-300" />
            <span>GPS</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 sm:gap-2">
        <button
          onClick={() => onEdit(branch)}
          className="flex-1 min-w-[60px] flex items-center justify-center gap-1 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs font-medium text-[#513012] bg-[#513012]/5 rounded-xl hover:bg-[#513012]/10 transition-colors"
        >
          <Pencil className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          Edit
        </button>
        {isActive ? (
          <button
            onClick={() => onDeactivate(branch)}
            disabled={deactivating === branch.id}
            className="flex-1 min-w-[60px] flex items-center justify-center gap-1 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs font-medium text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors disabled:opacity-50"
          >
            {deactivating === branch.id ? (
              <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            )}
            Deactivate
          </button>
        ) : (
          <button
            onClick={() => onActivate(branch)}
            disabled={activating === branch.id}
            className="flex-1 min-w-[60px] flex items-center justify-center gap-1 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs font-medium text-green-600 bg-green-50 rounded-xl hover:bg-green-100 transition-colors disabled:opacity-50"
          >
            {activating === branch.id ? (
              <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            )}
            Activate
          </button>
        )}
        {isBrandOwner && (
          <button
            onClick={() => onDelete(branch)}
            className="flex-1 min-w-[50px] flex items-center justify-center gap-1 px-2 sm:px-3 py-1.5 sm:py-2 text-[10px] sm:text-xs font-medium text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors"
            title="Permanently delete this branch"
          >
            <Trash2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Branches Page ───────────────────────────────────────────────────────────

export default function BranchesPage() {
  const { profile, isBrandOwner, profileLoading } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [branchesEnabled, setBranchesEnabled] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deactivating, setDeactivating] = useState<number | null>(null);
  const [activating, setActivating] = useState<number | null>(null);
  const [deletingBranch, setDeletingBranch] = useState<Branch | null>(null);

  const load = useCallback(async () => {
  setLoading(true);
  try {
    const enabled = await planSupportsBranches();
    setBranchesEnabled(enabled);
    if (enabled) {
      const list = await fetchBranches();
      setBranches(list);
    }
  } catch (err) {
    console.error('Failed to load branches:', getErrorMessage(err));
  } finally {
    setLoading(false);
  }
}, []);

  useEffect(() => {
    load();
  }, [load]);

const handleDeactivate = async (branch: Branch) => {
  if (!confirm(`Deactivate "${branch.name}"? Its QR codes will stop working. The branch data is preserved and can be restored by upgrading to Enterprise.`)) return;
  setDeactivating(branch.id);
  try {
    await deactivateBranch(branch.id);
    await load();
  } catch (err: any) {
    alert(getErrorMessage(err) || 'Failed to deactivate branch');
  } finally {
    setDeactivating(null);
  }
};

 const handleActivate = async (branch: Branch) => {
  setActivating(branch.id);
  try {
    await activateBranch(branch.id);
    await load();
  } catch (err: any) {
    alert(getErrorMessage(err) || 'Failed to activate branch');
  } finally {
    setActivating(null);
  }
};
  if (!loading && profileLoading) {
    return (
      <div className="flex items-center justify-center py-16 sm:py-20">
        <Loader2 className="w-6 h-6 sm:w-8 sm:h-8 text-[#513012] animate-spin" />
      </div>
    );
  }

  if (!loading && !isBrandOwner) {
    return (
      <div className="flex flex-col items-center justify-center py-16 sm:py-20 text-center px-4">
        <Building2 className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 mb-3 sm:mb-4" />
        <h2 className="text-base sm:text-lg font-bold text-gray-600 mb-1 sm:mb-2">Access Denied</h2>
        <p className="text-xs sm:text-sm text-gray-500">Only the brand owner can manage branches.</p>
      </div>
    );
  }

  if (!loading && !branchesEnabled) {
    return (
      <SubscriptionGuard>
        <div className="flex flex-col items-center justify-center py-16 sm:py-20 text-center px-4">
          <Building2 className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 mb-3 sm:mb-4" />
          <h3 className="text-sm sm:text-base font-semibold text-gray-600 mb-0.5 sm:mb-1">Branches not available on your plan</h3>
          <p className="text-xs sm:text-sm text-gray-400 max-w-sm">
            Upgrade to a plan that supports multiple branches to manage your locations.
          </p>
        </div>
      </SubscriptionGuard>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#513012] flex items-center gap-2">
            <Building2 className="w-5 h-5 sm:w-6 sm:h-6" />
            Branches
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Manage your restaurant locations. Each branch has its own tables, QR codes, and orders.
          </p>
        </div>
        <button
          onClick={() => { setEditingBranch(null); setShowForm(true); }}
          className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-[#513012] text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors w-full sm:w-auto justify-center"
        >
          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          Add Branch
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl sm:rounded-2xl border border-gray-100 p-4 sm:p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gray-200" />
                  <div>
                    <Skeleton className="h-4 sm:h-5 w-24 sm:w-32 bg-gray-200" />
                    <Skeleton className="h-3 w-16 sm:w-20 mt-0.5 bg-gray-200" />
                  </div>
                </div>
                <Skeleton className="w-14 h-5 bg-gray-200 rounded-full" />
              </div>
              <Skeleton className="h-3 w-full bg-gray-200 mb-4" />
              <Skeleton className="h-3 w-2/3 bg-gray-200 mb-3" />
              <div className="flex gap-2">
                <Skeleton className="flex-1 h-8 bg-gray-200 rounded-xl" />
                <Skeleton className="flex-1 h-8 bg-gray-200 rounded-xl" />
                <Skeleton className="w-8 h-8 bg-gray-200 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Branch list */}
      {!loading && branchesEnabled && (
        <>
          <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {branches.map((branch) => (
              <BranchCard
                key={branch.id}
                branch={branch}
                onEdit={(b) => { setEditingBranch(b); setShowForm(true); }}
                onDeactivate={handleDeactivate}
                onActivate={handleActivate}
                onDelete={setDeletingBranch}
                deactivating={deactivating}
                activating={activating}
                isBrandOwner={!!isBrandOwner}
              />
            ))}
          </div>

          {/* Empty state */}
          {branches.length === 0 && (
            <div className="bg-white rounded-xl sm:rounded-2xl border border-dashed border-gray-200 p-8 sm:p-12 text-center">
              <Building2 className="w-10 h-10 sm:w-12 sm:h-12 text-gray-300 mx-auto mb-3 sm:mb-4" />
              <h3 className="text-sm sm:text-base font-semibold text-gray-600 mb-0.5 sm:mb-1">No branches yet</h3>
              <p className="text-xs sm:text-sm text-gray-400 mb-3 sm:mb-4">
                Add your first branch to start managing multiple locations.
              </p>
              <button
                onClick={() => { setEditingBranch(null); setShowForm(true); }}
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 bg-[#513012] text-white text-xs sm:text-sm font-semibold rounded-xl hover:bg-[#3f250e] transition-colors"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                Add First Branch
              </button>
            </div>
          )}
        </>
      )}

      {/* Form modal */}
      {showForm && (
        <BranchFormModal
          branch={editingBranch}
          onClose={() => { setShowForm(false); setEditingBranch(null); }}
          onSaved={() => { setShowForm(false); setEditingBranch(null); load(); }}
        />
      )}

      {/* Delete confirmation modal */}
      {deletingBranch && (
        <DeleteBranchModal
          branch={deletingBranch}
          onClose={() => setDeletingBranch(null)}
          onDeleted={() => { setDeletingBranch(null); load(); }}
        />
      )}
    </div>
  );
}