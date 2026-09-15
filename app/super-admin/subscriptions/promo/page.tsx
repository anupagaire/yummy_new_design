'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Pencil, Trash2, RefreshCw, Tag, CheckCircle2,
  XCircle, Loader2, X, Save, Calendar, Users,
  ChevronLeft, ChevronRight, Copy, Eye, EyeOff,
} from 'lucide-react';
import { promosApi, plansApi, PromoCode, Plan } from '@/lib/subscription-api';
import Swal from 'sweetalert2';

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-NP', { year: 'numeric', month: 'short', day: 'numeric' });
}

function isExpired(d: string) {
  return new Date(d) < new Date();
}

function getPageNumbers(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, '…', total];
  if (current >= total - 3) return [1, '…', total - 4, total - 3, total - 2, total - 1, total];
  return [1, '…', current - 1, current, current + 1, '…', total];
}

interface PromoFormData {
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: string;
  valid_from: string;
  valid_until: string;
  max_usage: number;
  active: boolean;
  show_on_site: boolean;
  one_time_per_user: boolean;
  stackable: boolean;
  applicable_plans: number[];
  applicable_restaurants: number[];
}

function nowIso() {
  return new Date().toISOString().slice(0, 16);
}

function futureIso(days = 30) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 16);
}

const EMPTY_FORM: PromoFormData = {
  code: '',
  description: '',
  discount_type: 'percentage',
  discount_value: '10',
  valid_from: nowIso(),
  valid_until: futureIso(30),
  max_usage: 100,
  active: true,
  show_on_site: true,
  one_time_per_user: true,
  stackable: false,
  applicable_plans: [],
  applicable_restaurants: [],
};

function Field({
  label,
  children,
  required,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <div>
      <label className="text-xs font-semibold mb-1 block text-gray-700">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function PromoFormModal({
  initial,
  plans,
  onClose,
  onSaved,
}: {
  initial: PromoCode | null;
  plans: Plan[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<PromoFormData>(
    initial
      ? {
          code:                   initial.code,
          description:            initial.description,
          discount_type:          initial.discount_type,
          discount_value:         initial.discount_value,
          valid_from:             initial.valid_from.slice(0, 16),
          valid_until:            initial.valid_until.slice(0, 16),
          max_usage:              initial.max_usage,
          active:                 initial.active,
          show_on_site:           initial.show_on_site,
          one_time_per_user:      initial.one_time_per_user,
          stackable:              initial.stackable,
          applicable_plans:       initial.applicable_plans,
          applicable_restaurants: initial.applicable_restaurants,
        }
      : EMPTY_FORM,
  );

  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: keyof PromoFormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value }));

  const togglePlan = (id: number) => {
    setForm(f => ({
      ...f,
      applicable_plans: f.applicable_plans.includes(id)
        ? f.applicable_plans.filter(x => x !== id)
        : [...f.applicable_plans, id],
    }));
  };

  const handleSave = async () => {
    if (!form.code.trim() || !form.discount_value) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        valid_from:  new Date(form.valid_from).toISOString(),
        valid_until: new Date(form.valid_until).toISOString(),
      };
      if (initial) {
        await promosApi.update(initial.id, payload as any);
      } else {
        await promosApi.create(payload as any);
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = "w-full px-3 py-2.5 rounded-xl text-sm outline-none border border-gray-200 bg-white focus:border-[#513012] focus:ring-2 focus:ring-[#513012]/10 transition-all";

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className="fixed z-50 rounded-2xl overflow-y-auto w-[95%] max-w-lg bg-white"
        style={{
          top: '50%', left: '50%',
          transform: 'translate(-50%,-50%)',
          maxHeight: '90vh',
          boxShadow: '0 24px 64px rgba(0,0,0,0.15)',
        }}
      >
        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-bold text-lg sm:text-xl text-[#513012]">
              {initial ? 'Edit Promo Code' : 'Create Promo Code'}
            </h2>
            <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg transition">
              <X size={20} className="text-gray-500" />
            </button>
          </div>

          <div className="space-y-3 sm:space-y-4">
            <Field label="Promo Code" required>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="e.g. SAVE30"
                className={`${inputCls} font-mono uppercase`}
              />
            </Field>

            <Field label="Description">
              <input type="text" value={form.description} onChange={set('description')} placeholder="What does this promo do?" className={inputCls} />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Discount Type" required>
                <select value={form.discount_type} onChange={set('discount_type')} className={inputCls}>
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (Rs.)</option>
                </select>
              </Field>
              <Field label={form.discount_type === 'percentage' ? 'Discount (%)' : 'Discount (Rs.)'} required>
                <input
                  type="number"
                  value={form.discount_value}
                  onChange={set('discount_value')}
                  min="0"
                  max={form.discount_type === 'percentage' ? '100' : undefined}
                  step="0.01"
                  className={inputCls}
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Valid From" required>
                <input type="datetime-local" value={form.valid_from} onChange={set('valid_from')} className={inputCls} />
              </Field>
              <Field label="Valid Until" required>
                <input type="datetime-local" value={form.valid_until} onChange={set('valid_until')} className={inputCls} />
              </Field>
            </div>

            <Field label="Max Total Usages">
              <input
                type="number"
                value={form.max_usage}
                onChange={e => setForm(f => ({ ...f, max_usage: parseInt(e.target.value) || 1 }))}
                min="1"
                className={inputCls}
              />
            </Field>

            <div className="flex flex-wrap gap-4">
              {([
                { key: 'active' as const,           label: 'Active'                    },
                { key: 'show_on_site' as const,     label: 'Show on main site'         },
                { key: 'one_time_per_user' as const, label: 'One-time per user'         },
                { key: 'stackable' as const,         label: 'Stackable'                 },
              ]).map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer">
                  <button
                    type="button"
                    onClick={() => setForm(f => ({ ...f, [key]: !f[key] }))}
                    className="w-10 h-5 rounded-full transition-all relative shrink-0"
                    style={{ background: form[key] ? '#513012' : '#d1d5db' }}
                  >
                    <span
                      className="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all"
                      style={{ left: form[key] ? '1.25rem' : '0.125rem' }}
                    />
                  </button>
                  <span className="text-xs sm:text-sm text-gray-600">{label}</span>
                </label>
              ))}
            </div>

            {plans.length > 0 && (
              <Field label="Applicable Plans (leave empty = all plans)">
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {plans.map(p => {
                    const selected = form.applicable_plans.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => togglePlan(p.id)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all ${
                          selected
                            ? 'bg-[#513012] text-white border-[#513012]'
                            : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </Field>
            )}
          </div>

          {error && <p className="mt-4 text-sm text-center text-red-600">{error}</p>}

          <div className="flex gap-3 mt-5">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !form.code.trim()}
              className="flex-1 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 bg-[#513012] text-white hover:bg-[#3f250e] transition disabled:opacity-60"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {saving ? 'Saving…' : initial ? 'Save Changes' : 'Create Promo'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

const PAGE_SIZE = 10;

// Mobile Card Component
function PromoMobileCard({ 
  promo, 
  index, 
  planNames, 
  onEdit, 
  onDelete, 
  onToggleActive, 
  onToggleShow 
}: { 
  promo: PromoCode; 
  index: number; 
  planNames: Record<number, string>; 
  onEdit: (promo: PromoCode) => void; 
  onDelete: (promo: PromoCode) => void; 
  onToggleActive: (promo: PromoCode) => void; 
  onToggleShow: (promo: PromoCode) => void; 
}) {
  const expired = isExpired(promo.valid_until);
  const discLabel = promo.discount_type === 'percentage'
    ? `${parseFloat(promo.discount_value)}% off`
    : `Rs. ${parseFloat(promo.discount_value).toLocaleString()} off`;

  return (
    <div className="bg-white rounded-xl border border-gray-100 p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400 font-mono">#{index}</span>
            <span className="font-mono font-bold text-sm text-[#513012]">{promo.code}</span>
          </div>
          {promo.description && (
            <p className="text-xs text-gray-500 mt-0.5">{promo.description}</p>
          )}
        </div>
        <div className="flex items-center gap-1">
          {promo.active && !expired ? (
            <span className="flex items-center gap-0.5 text-xs font-semibold text-green-600">
              <CheckCircle2 size={12} /> Active
            </span>
          ) : expired ? (
            <span className="flex items-center gap-0.5 text-xs font-semibold text-gray-400">
              <XCircle size={12} /> Expired
            </span>
          ) : (
            <span className="flex items-center gap-0.5 text-xs font-semibold text-gray-400">
              <XCircle size={12} /> Inactive
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>
          <span className="text-gray-500">Discount:</span>
          <span className="ml-1 font-semibold text-amber-700">{discLabel}</span>
        </div>
        <div>
          <span className="text-gray-500">Usage:</span>
          <span className="ml-1 font-semibold">{promo.used_count}/{promo.max_usage}</span>
        </div>
        <div>
          <span className="text-gray-500">From:</span>
          <span className="ml-1">{fmtDate(promo.valid_from)}</span>
        </div>
        <div>
          <span className="text-gray-500">Until:</span>
          <span className="ml-1">{fmtDate(promo.valid_until)}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 mt-2">
        {promo.applicable_plans.length === 0 ? (
          <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-500">All plans</span>
        ) : (
          promo.applicable_plans.slice(0, 3).map(id => (
            <span key={id} className="px-2 py-0.5 rounded-full text-xs bg-green-50 text-green-700">
              {planNames[id] ?? `#${id}`}
            </span>
          ))
        )}
        {promo.applicable_plans.length > 3 && (
          <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-500">
            +{promo.applicable_plans.length - 3}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-gray-100">
        {promo.show_on_site ? (
          <span className="px-2 py-0.5 rounded text-xs bg-blue-50 text-blue-600">public</span>
        ) : (
          <span className="px-2 py-0.5 rounded text-xs bg-amber-50 text-amber-600">private</span>
        )}
        {promo.one_time_per_user && (
          <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-500">1x/user</span>
        )}
        {promo.stackable && (
          <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-500">stackable</span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 mt-3 pt-3 border-t border-gray-100">
        {!expired && (
          <>
            <button
              onClick={() => onToggleActive(promo)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-gray-200 hover:bg-gray-50 text-gray-600"
            >
              {promo.active ? 'Deactivate' : 'Activate'}
            </button>
            <button
              onClick={() => onToggleShow(promo)}
              className="px-2.5 py-1 rounded-lg text-xs font-medium border border-gray-200 hover:bg-gray-50 text-gray-600"
            >
              {promo.show_on_site ? 'Hide' : 'Show'}
            </button>
          </>
        )}
        <button
          onClick={() => onEdit(promo)}
          className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50"
        >
          <Pencil size={13} className="text-gray-500" />
        </button>
        <button
          onClick={() => onDelete(promo)}
          className="p-1.5 rounded-lg border border-red-100 hover:bg-red-50"
        >
          <Trash2 size={13} className="text-red-400" />
        </button>
      </div>
    </div>
  );
}

export default function SuperAdminPromosPage() {
  const [promos,      setPromos]      = useState<PromoCode[]>([]);
  const [plans,       setPlans]       = useState<Plan[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [refreshing,  setRefreshing]  = useState(false);
  const [editPromo,   setEditPromo]   = useState<PromoCode | null | undefined>(undefined);
  const [showExpired, setShowExpired] = useState(false);
  const [page,        setPage]        = useState(1);

  const planNames: Record<number, string> = Object.fromEntries(plans.map(p => [p.id, p.name]));

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    try {
      const [promosRes, plansRes] = await Promise.all([
        promosApi.list('page_size=100'),
        plansApi.list('page_size=50'),
      ]);
      setPromos(promosRes.results);
      setPlans(plansRes.results);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);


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

const handleDelete = async (promo: PromoCode) => {
  const result = await Swal.fire({
    title: `Delete promo "${promo.code}"?`,
    text: 'This action cannot be undone.',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Yes, delete',
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#dc2626',
    cancelButtonColor: '#6b7280',
  });

  if (!result.isConfirmed) return;

  try {
    await promosApi.delete(promo.id);
    setPromos(prev => prev.filter(p => p.id !== promo.id));
    Toast.fire({ icon: 'success', title: `Promo "${promo.code}" deleted` });
  } catch (e: any) {
    Toast.fire({ icon: 'error', title: e.message || 'Delete failed' });
  }
};
  const handleToggleActive = async (promo: PromoCode) => {
    try {
      const updated = await promosApi.patch(promo.id, { active: !promo.active });
      setPromos(prev => prev.map(p => p.id === promo.id ? updated : p));
    } catch (e: any) {
      alert(e.message || 'Update failed.');
    }
  };

  const handleToggleShowOnSite = async (promo: PromoCode) => {
    try {
      const updated = await promosApi.patch(promo.id, { show_on_site: !promo.show_on_site });
      setPromos(prev => prev.map(p => p.id === promo.id ? updated : p));
    } catch (e: any) {
      alert(e.message || 'Update failed.');
    }
  };

  const visible = promos.filter(p => showExpired ? true : !isExpired(p.valid_until));
  const totalPages = Math.ceil(visible.length / PAGE_SIZE);
  const paginated = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const stats = {
    total:   promos.length,
    active:  promos.filter(p => p.active && !isExpired(p.valid_until)).length,
    expired: promos.filter(p => isExpired(p.valid_until)).length,
    used:    promos.reduce((sum, p) => sum + p.used_count, 0),
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012]">
            Promo Codes
          </h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Create and manage discount codes</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => load(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm border border-gray-200 hover:bg-gray-50 transition"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            onClick={() => setEditPromo(null)}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-sm font-bold bg-[#513012] text-white hover:bg-[#3f250e] transition"
          >
            <Plus size={14} /> <span className="hidden xs:inline">New Promo</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total',      value: stats.total,   color: '#513012' },
          { label: 'Active',     value: stats.active,  color: '#16a34a' },
          { label: 'Expired',    value: stats.expired, color: '#6b7280' },
          { label: 'Total Uses', value: stats.used,    color: '#7e22ce' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 border border-gray-100 shadow-sm">
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-gray-500 mb-0.5">{label}</p>
            <p className="text-lg sm:text-2xl font-bold" style={{ color }}>{value}</p>
          </div>
        ))}
      </div>

      {error && (
        <div className="p-3 sm:p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs sm:text-sm">{error}</div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Table header row */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-100 flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-semibold text-sm sm:text-base text-gray-800">
            Promo Codes
            <span className="text-xs sm:text-sm font-normal text-gray-500 ml-2">({visible.length})</span>
          </h2>
          <button
            onClick={() => { setShowExpired(x => !x); setPage(1); }}
            className="text-xs font-semibold text-[#513012] hover:text-[#3f250e] transition"
          >
            {showExpired ? 'Hide expired' : `Show expired (${stats.expired})`}
          </button>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-gray-300 border-t-[#513012] rounded-full animate-spin" />
          </div>
        ) : visible.length === 0 ? (
          <div className="text-center py-12 sm:py-16 text-gray-500">
            <Tag size={40} className="mx-auto mb-3 opacity-20" />
            <p className="font-medium mb-4 text-sm">No promo codes yet</p>
            <button
              onClick={() => setEditPromo(null)}
              className="px-6 py-2.5 rounded-xl text-sm font-bold bg-[#513012] text-white hover:bg-[#3f250e] transition"
            >
              Create your first promo
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    {['S.N.', 'Code', 'Discount', 'Validity', 'Usage', 'Plans', 'Flags', 'Status', 'Actions'].map(h => (
                      <th key={h} className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {paginated.map((promo, index) => {
                    const expired = isExpired(promo.valid_until);
                    const discLabel = promo.discount_type === 'percentage'
                      ? `${parseFloat(promo.discount_value)}% off`
                      : `Rs. ${parseFloat(promo.discount_value).toLocaleString()} off`;

                    return (
                      <tr
                        key={promo.id}
                        className="hover:bg-gray-50 transition-colors"
                        style={{ opacity: expired ? 0.65 : 1 }}
                      >
                        <td className="py-3 px-4 text-xs text-gray-400 font-mono">
                          {(page - 1) * PAGE_SIZE + index + 1}
                        </td>

                        <td className="py-3 px-4">
                          <p className="font-mono font-bold tracking-widest text-[#513012]">
                            {promo.code}
                          </p>
                          {promo.description && (
                            <p className="text-xs text-gray-500 mt-0.5">{promo.description}</p>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap bg-amber-50 text-amber-700">
                            <Tag size={11} /> {discLabel}
                          </span>
                        </td>

                        <td className="py-3 px-4 text-xs text-gray-500">
                          <div className="whitespace-nowrap">{fmtDate(promo.valid_from)}</div>
                          <div className="whitespace-nowrap text-gray-400">→ {fmtDate(promo.valid_until)}</div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1 text-xs text-gray-500 whitespace-nowrap">
                            <Users size={11} />
                            <span>
                              <span className="font-semibold text-gray-700">{promo.used_count}</span>
                              {' / '}{promo.max_usage}
                            </span>
                          </div>
                          <div className="mt-1 h-1 w-16 bg-gray-100 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#513012]"
                              style={{
                                width: `${Math.min(100, (promo.used_count / promo.max_usage) * 100)}%`,
                              }}
                            />
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {promo.applicable_plans.length === 0 ? (
                            <span className="text-xs text-gray-400">All plans</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {promo.applicable_plans.slice(0, 2).map(id => (
                                <span key={id} className="px-2 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-700">
                                  {planNames[id] ?? `#${id}`}
                                </span>
                              ))}
                              {promo.applicable_plans.length > 2 && (
                                <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-500">
                                  +{promo.applicable_plans.length - 2}
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-0.5">
                            {promo.show_on_site ? (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-blue-50 text-blue-600 whitespace-nowrap">
                                public
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-50 text-amber-600 whitespace-nowrap">
                                private
                              </span>
                            )}
                            {promo.one_time_per_user && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-gray-100 text-gray-500 whitespace-nowrap">
                                1x/user
                              </span>
                            )}
                            {promo.stackable && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-gray-100 text-gray-500 whitespace-nowrap">
                                stackable
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          {promo.active && !expired ? (
                            <span className="flex items-center gap-1 text-xs font-semibold text-green-600 whitespace-nowrap">
                              <CheckCircle2 size={11} /> Active
                            </span>
                          ) : expired ? (
                            <span className="flex items-center gap-1 text-xs font-semibold text-gray-400 whitespace-nowrap">
                              <XCircle size={11} /> Expired
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs font-semibold text-gray-400 whitespace-nowrap">
                              <XCircle size={11} /> Inactive
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            {!expired && (
                              <>
                                <button
                                  onClick={() => handleToggleActive(promo)}
                                  className="px-2 py-1 rounded-lg text-xs font-medium border border-gray-200 hover:bg-gray-50 text-gray-600 whitespace-nowrap"
                                >
                                  {promo.active ? 'Deactivate' : 'Activate'}
                                </button>
                                <button
                                  onClick={() => handleToggleShowOnSite(promo)}
                                  className="px-2 py-1 rounded-lg text-xs font-medium border border-gray-200 hover:bg-gray-50 text-gray-600 whitespace-nowrap"
                                >
                                  {promo.show_on_site ? 'Hide' : 'Show'}
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => setEditPromo(promo)}
                              className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50"
                            >
                              <Pencil size={13} className="text-gray-500" />
                            </button>
                            <button
                              onClick={() => handleDelete(promo)}
                              className="p-1.5 rounded-lg border border-red-100 hover:bg-red-50"
                            >
                              <Trash2 size={13} className="text-red-400" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden p-3">
              {paginated.map((promo, index) => (
                <PromoMobileCard
                  key={promo.id}
                  promo={promo}
                  index={(page - 1) * PAGE_SIZE + index + 1}
                  planNames={planNames}
                  onEdit={setEditPromo}
                  onDelete={handleDelete}
                  onToggleActive={handleToggleActive}
                  onToggleShow={handleToggleShowOnSite}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-4 border-t border-gray-100">
                <p className="text-xs text-gray-500 order-2 sm:order-1">
                  Page {page} of {totalPages} · {visible.length} results
                </p>
                <div className="flex items-center gap-1 order-1 sm:order-2">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <div className="flex items-center gap-0.5">
                    {getPageNumbers(page, totalPages).map((p, i) =>
                      p === '…' ? (
                        <span key={`e-${i}`} className="px-1.5 text-xs text-gray-400 select-none">…</span>
                      ) : (
                        <button
                          key={p}
                          onClick={() => setPage(Number(p))}
                          className={`min-w-[30px] px-2 py-1.5 rounded-lg text-xs border transition ${
                            p === page
                              ? 'bg-[#513012] text-white border-[#513012] font-semibold'
                              : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {p}
                        </button>
                      )
                    )}
                  </div>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Form modal */}
      {editPromo !== undefined && (
        <PromoFormModal
          initial={editPromo}
          plans={plans}
          onClose={() => setEditPromo(undefined)}
          onSaved={() => load(true)}
        />
      )}
    </div>
  );
}