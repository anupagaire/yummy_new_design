'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  X,
  Loader2,
  AlertTriangle,
  ChevronRight,
  Globe,
  AlertCircle,
} from 'lucide-react';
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
  branch: Branch | null; // null = create mode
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
      setError(err.message || 'Failed to save branch');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto z-10">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <h2 className="text-lg font-bold text-primary">
            {branch ? 'Edit Branch' : 'Create Branch'}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Branch Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              placeholder="e.g. Downtown Branch"
            />
          </div>

          {/* Address */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1">Address *</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
              placeholder="Full street address"
            />
          </div>

          {/* City + ZIP */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">City *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                placeholder="City"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">ZIP Code</label>
              <input
                type="text"
                value={form.zip}
                onChange={(e) => setForm({ ...form, zip: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                placeholder="Optional"
              />
            </div>
          </div>

          {/* Venue Type + Table Count */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Venue Type</label>
              <select
                value={form.venue_type}
                onChange={(e) => setForm({ ...form, venue_type: e.target.value as any })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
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
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                placeholder="Optional"
              />
            </div>
          </div>

          {/* Lat / Lng */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                placeholder="27.7172"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/40"
                placeholder="85.3240"
              />
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-2 pt-2">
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
              className="px-5 py-2 text-sm font-semibold text-white bg-primary rounded-xl hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-2"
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
      setError(err.message || 'Failed to delete branch');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md z-10 overflow-hidden">
        <div className="bg-red-50 px-6 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-red-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-red-700">Delete Branch</h2>
            <p className="text-xs text-red-500">This action cannot be undone</p>
          </div>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">
            <p className="font-semibold mb-1">This will permanently delete:</p>
            <ul className="list-disc list-inside space-y-0.5 text-red-600">
              <li>All menu items and categories</li>
              <li>All orders and order history</li>
              <li>All QR codes and table/room definitions</li>
              <li>All photos, reviews, and branch settings</li>
            </ul>
          </div>

          <p className="text-sm text-gray-600">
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
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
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
              className="px-5 py-2 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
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

// ─── Branches Page ───────────────────────────────────────────────────────────

export default function BranchesPage() {
  const { profile, isBrandOwner, profileLoading } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [branchesEnabled, setBranchesEnabled] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null); // null = create mode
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
    } catch {
      // silently fail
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
      alert(err.message || 'Failed to deactivate branch');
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
      alert(err.message || 'Failed to activate branch');
    } finally {
      setActivating(null);
    }
  };

  // While profile is loading, isBrandOwner may not be determined yet — show a loading state
  // instead of flashing "Access Denied" on session restore.
  if (!loading && profileLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  // Non-brand owners can't access this page
  if (!loading && !isBrandOwner) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Building2 className="w-12 h-12 text-gray-300 mb-4" />
        <h2 className="text-lg font-bold text-gray-600 mb-2">Access Denied</h2>
        <p className="text-sm text-gray-500">Only the brand owner can manage branches.</p>
      </div>
    );
  }

  // Branches not supported by current plan — show upgrade prompt
  if (!loading && !branchesEnabled) {
    return (
      <SubscriptionGuard>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Building2 className="w-12 h-12 text-gray-300 mb-4" />
          <h3 className="font-semibold text-gray-600 mb-1">Branches not available on your plan</h3>
          <p className="text-sm text-gray-400">
            Upgrade to a plan that supports multiple branches to manage your locations.
          </p>
        </div>
      </SubscriptionGuard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Building2 className="w-6 h-6" />
            Branches
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage your restaurant locations. Each branch has its own tables, QR codes, and orders.
          </p>
        </div>
        <button
          onClick={() => { setEditingBranch(null); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-semibold rounded-xl hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Branch
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      )}

      {/* Branch list */}
      {!loading && branchesEnabled && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {branches.map((branch) => (
            <div
              key={branch.id}
              className={`bg-white rounded-2xl border p-5 transition-all hover:shadow-md ${
                branch.status ? 'border-primary/10' : 'border-gray-200 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <MapPin className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-primary truncate">{branch.name}</h3>
                    <p className="text-xs text-gray-400 truncate">{branch.city}</p>
                  </div>
                </div>
                {!branch.status && (
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-gray-100 text-gray-500 rounded-full shrink-0">
                    Inactive
                  </span>
                )}
              </div>

              <p className="text-xs text-gray-500 mb-4 line-clamp-2">{branch.address}</p>

              <div className="flex items-center gap-2 text-xs text-gray-400 mb-4">
                {branch.table_count != null && (
                  <span className="flex items-center gap-1">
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

              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setEditingBranch(branch); setShowForm(true); }}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-primary bg-primary/5 rounded-xl hover:bg-primary/10 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                {branch.status ? (
                  <button
                    onClick={() => handleDeactivate(branch)}
                    disabled={deactivating === branch.id}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors disabled:opacity-50"
                  >
                    {deactivating === branch.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    Deactivate
                  </button>
                ) : (
                  <button
                    onClick={() => handleActivate(branch)}
                    disabled={activating === branch.id}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-green-600 bg-green-50 rounded-xl hover:bg-green-100 transition-colors disabled:opacity-50"
                  >
                    {activating === branch.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                    Activate
                  </button>
                )}
                {isBrandOwner && (
                  <button
                    onClick={() => setDeletingBranch(branch)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 bg-red-50 rounded-xl hover:bg-red-100 transition-colors"
                    title="Permanently delete this branch"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Empty state */}
          {branches.length === 0 && (
            <div className="col-span-full bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center">
              <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="font-semibold text-gray-600 mb-1">No branches yet</h3>
              <p className="text-sm text-gray-400 mb-4">
                Add your first branch to start managing multiple locations.
              </p>
              <button
                onClick={() => { setEditingBranch(null); setShowForm(true); }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white text-sm font-semibold rounded-xl hover:bg-primary/90 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add First Branch
              </button>
            </div>
          )}
        </div>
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
