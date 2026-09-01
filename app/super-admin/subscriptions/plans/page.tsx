'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Plus, Pencil, Trash2, RefreshCw, Crown, Zap, Gift,
  CheckCircle2, XCircle, Loader2, X, Save, PlusCircle, MinusCircle,
} from 'lucide-react';
import { plansApi, Plan } from '@/lib/subscription-api';

function parseKeyValuePairs(val: any): { key: string; value: string }[] {
  if (!val) return [];
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (typeof parsed === 'object' && parsed !== null) {
        return Object.entries(parsed).map(([k, v]) => ({ key: k, value: String(v) }));
      }
    } catch {}
    return val.split('\n')
      .filter(line => line.trim())
      .map(line => {
        const sep = line.includes(':') ? ':' : '=';
        const parts = line.split(sep);
        return { key: parts[0].trim(), value: parts.slice(1).join(sep).trim() || '-' };
      });
  }
  if (typeof val === 'object' && val !== null) {
    return Object.entries(val).map(([k, v]) => ({ key: k, value: String(v) }));
  }
  return [];
}

function toJSONString(pairs: { key: string; value: string }[]): string {
  const obj: Record<string, string> = {};
  pairs.forEach(({ key, value }) => {
    if (key.trim()) {
      obj[key.trim()] = value.trim() || '-';
    }
  });
  return JSON.stringify(obj);
}

function planAccent(plan: Plan) {
  if (plan.is_trial) return '#16a34a';
  const p = parseFloat(plan.price);
  if (p < 2000) return '#1d4ed8';
  return '#7e22ce';
}

function PlanIcon({ plan }: { plan: Plan }) {
  const accent = planAccent(plan);
  if (plan.is_trial) return <Gift size={18} color={accent} />;
  if (parseFloat(plan.price) < 2000) return <Zap size={18} color={accent} />;
  return <Crown size={18} color={accent} />;
}

interface PlanFormData {
  code: string;
  name: string;
  description: string;
  price: string;
  duration_days: number;
  features: { key: string; value: string }[];
  limits: { key: string; value: string }[];
  is_trial: boolean;
  is_active: boolean;
  ordering: number;
}

const EMPTY_FORM: PlanFormData = {
  code: 'free_trial',
  name: '',
  description: '',
  price: '0',
  duration_days: 30,
  features: [],
  limits: [],
  is_trial: false,
  is_active: true,
  ordering: 0,
};

// ✅ FIX: Extract KeyValueInput as a separate component outside PlanFormModal
function KeyValueInput({ 
  items, 
  onAdd, 
  onRemove, 
  onUpdate,
  label,
  addLabel,
}: {
  items: { key: string; value: string }[];
  onAdd: () => void;
  onRemove: (index: number) => void;
  onUpdate: (index: number, field: 'key' | 'value', val: string) => void;
  label: string;
  addLabel: string;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-xs font-semibold" style={{ color: '#9a7458' }}>
          {label}
        </label>
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-1 text-xs font-medium text-[#513012] hover:text-[#3f250e] transition"
        >
          <PlusCircle size={14} /> {addLabel}
        </button>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-gray-400 italic">No items added yet. Click &quot;{addLabel}&quot; to add.</p>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => (
            <div key={`${label}-${index}`} className="flex items-center gap-2">
              <input
                type="text"
                value={item.key}
                onChange={(e) => onUpdate(index, 'key', e.target.value)}
                placeholder="Key (e.g. max_tables)"
                className="flex-1 px-3 py-2 rounded-lg text-sm outline-none border border-gray-200 bg-white focus:border-[#513012] focus:ring-2 focus:ring-[#513012]/10 transition-all"
              />
              <span className="text-gray-400 text-xs">:</span>
              <input
                type="text"
                value={item.value}
                onChange={(e) => onUpdate(index, 'value', e.target.value)}
                placeholder="Value (e.g. 20)"
                className="flex-1 px-3 py-2 rounded-lg text-sm outline-none border border-gray-200 bg-white focus:border-[#513012] focus:ring-2 focus:ring-[#513012]/10 transition-all"
              />
              <button
                type="button"
                onClick={() => onRemove(index)}
                className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
              >
                <MinusCircle size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PlanFormModal({
  initial,
  onClose,
  onSaved,
}: {
  initial: Plan | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState<PlanFormData>(
    initial
      ? {
          code:          initial.code,
          name:          initial.name,
          description:   initial.description,
          price:         initial.price,
          duration_days: initial.duration_days,
          features:      parseKeyValuePairs(initial.features),
          limits:        parseKeyValuePairs(initial.limits),
          is_trial:      initial.is_trial,
          is_active:     initial.is_active,
          ordering:      initial.ordering,
        }
      : EMPTY_FORM,
  );
  const [saving, setSaving] = useState(false);
  const [error,  setError]  = useState('');

  const set = (k: keyof PlanFormData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value }));

  const addFeature = () => {
    setForm(f => ({ ...f, features: [...f.features, { key: '', value: '' }] }));
  };

  const removeFeature = (index: number) => {
    setForm(f => ({ ...f, features: f.features.filter((_, i) => i !== index) }));
  };

  const updateFeature = (index: number, field: 'key' | 'value', val: string) => {
    setForm(f => ({
      ...f,
      features: f.features.map((item, i) => 
        i === index ? { ...item, [field]: val } : item
      ),
    }));
  };

  const addLimit = () => {
    setForm(f => ({ ...f, limits: [...f.limits, { key: '', value: '' }] }));
  };

  const removeLimit = (index: number) => {
    setForm(f => ({ ...f, limits: f.limits.filter((_, i) => i !== index) }));
  };

  const updateLimit = (index: number, field: 'key' | 'value', val: string) => {
    setForm(f => ({
      ...f,
      limits: f.limits.map((item, i) => 
        i === index ? { ...item, [field]: val } : item
      ),
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.price) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        features: toJSONString(form.features),
        limits: toJSONString(form.limits),
      };
      if (initial) {
        await plansApi.update(initial.id, payload as any);
      } else {
        await plansApi.create(payload as any);
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  const Field = ({ label, children, required }: {
    label: string; children: React.ReactNode; required?: boolean;
  }) => (
    <div>
      <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
        {label} {required && <span style={{ color: '#dc2626' }}>*</span>}
      </label>
      {children}
    </div>
  );

  const inputCls = "w-full px-3 py-2.5 rounded-xl text-sm outline-none border border-gray-200 bg-white focus:border-[#513012] focus:ring-2 focus:ring-[#513012]/10 transition-all";

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
      >
      <div
        className="rounded-2xl sm:rounded-3xl overflow-y-auto w-full max-w-lg bg-white pointer-events-auto"
        style={{
          maxHeight: '90vh',
          boxShadow: '0 24px 64px rgba(0,0,0,0.15)',
        }}
      >
        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 sm:mb-6">
            <h2 className="font-bold text-lg sm:text-xl" style={{ color: '#513012' }}>
              {initial ? 'Edit Plan' : 'Create New Plan'}
            </h2>
            <button onClick={onClose}><X size={20} className="text-gray-500" /></button>
          </div>

          <div className="space-y-3 sm:space-y-4">
            <Field label="Plan Name" required>
              <input type="text" value={form.name} onChange={set('name')} placeholder="e.g. Pro Plan" className={inputCls} />
            </Field>

            <Field label="Description">
              <textarea
                value={form.description}
                onChange={set('description')}
                placeholder="Short description shown to customers"
                rows={2}
                className={`${inputCls} resize-none`}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Field label="Price (Rs.)" required>
                <input
                  type="number"
                  value={form.price}
                  onChange={set('price')}
                  min="0"
                  step="0.01"
                  placeholder="0"
                  className={inputCls}
                />
              </Field>
              <Field label="Duration (days)" required>
                <input
                  type="number"
                  value={form.duration_days}
                  onChange={e => setForm(f => ({ ...f, duration_days: parseInt(e.target.value) || 30 }))}
                  min="1"
                  className={inputCls}
                />
              </Field>
            </div>

            {/* ✅ Features - Using extracted component */}
            <KeyValueInput
              items={form.features}
              onAdd={addFeature}
              onRemove={removeFeature}
              onUpdate={updateFeature}
              label="Features"
              addLabel="Add Feature"
            />

            {/* ✅ Limits - Using extracted component */}
            <KeyValueInput
              items={form.limits}
              onAdd={addLimit}
              onRemove={removeLimit}
              onUpdate={updateLimit}
              label="Limits"
              addLabel="Add Limit"
            />

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Field label="Display Order">
                <input
                  type="number"
                  value={form.ordering}
                  onChange={e => setForm(f => ({ ...f, ordering: parseInt(e.target.value) || 0 }))}
                  className={inputCls}
                />
              </Field>
              <div className="flex flex-col gap-2 pt-4">
                {([
                  { key: 'is_trial' as const, label: 'Is Trial Plan' },
                  { key: 'is_active' as const, label: 'Is Active' },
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
            </div>
          </div>

          {error && <p className="mt-4 text-sm text-center text-red-600">{error}</p>}

          <div className="flex gap-3 mt-5 sm:mt-6">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !form.name.trim()}
              className="flex-1 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
              style={{ background: '#513012', color: '#fff', opacity: saving || !form.name.trim() ? 0.7 : 1 }}
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {saving ? 'Saving…' : initial ? 'Save Changes' : 'Create Plan'}
            </button>
          </div>
        </div>
      </div>
      </div>
    </>
  );
}

function PlanCard({
  plan,
  onEdit,
  onDelete,
  onToggleActive,
  isExpanded,
  onToggleExpand,
}: {
  plan: Plan;
  onEdit: (plan: Plan) => void;
  onDelete: (plan: Plan) => void;
  onToggleActive: (plan: Plan) => void;
  isExpanded: boolean;
  onToggleExpand: () => void;
}) {
  const accent = planAccent(plan);
  const features = parseKeyValuePairs(plan.features);
  const limits   = parseKeyValuePairs(plan.limits);
  // Merge features + limits for the combined "What's Included" display
  // Check isUnlimited first (null/None = Unlimited), then isBool, then numeric
  const allHighlights = [
    ...features.map(f => ({
      key: f.key,
      value: f.value,
      isUnlimited: f.value === 'null' || f.value === 'None',
      isBool: f.value === 'true' || f.value === 'True',
      type: 'feature' as const,
    })),
    ...limits.map(l => ({
      key: l.key,
      value: l.value,
      isUnlimited: l.value === 'null' || l.value === 'None',
      isBool: l.value === 'true' || l.value === 'True',
      type: 'limit' as const,
    })),
  ];

  return (
    <div
      className="rounded-xl sm:rounded-2xl border bg-white p-4 sm:p-5 flex flex-col gap-3 sm:gap-4 shadow-sm hover:shadow-md transition-shadow"
      style={{ borderColor: plan.is_active ? `${accent}44` : '#e5e7eb' }}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <PlanIcon plan={plan} />
          <div className="min-w-0">
            <p className="font-bold text-sm sm:text-base text-gray-800 truncate">{plan.name}</p>
            <p className="text-[10px] sm:text-xs text-gray-500 font-mono truncate">{plan.code}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {plan.is_active ? (
            <span className="flex items-center gap-0.5 text-[10px] sm:text-xs font-semibold text-green-600">
              <CheckCircle2 size={11} /> <span className="hidden xs:inline">Active</span>
            </span>
          ) : (
            <span className="flex items-center gap-0.5 text-[10px] sm:text-xs font-semibold text-gray-400">
              <XCircle size={11} /> <span className="hidden xs:inline">Inactive</span>
            </span>
          )}
        </div>
      </div>

      <div>
        <p className="text-xl sm:text-2xl font-bold" style={{ color: '#513012' }}>
          {parseFloat(plan.price) === 0 ? 'Free' : `Rs. ${parseFloat(plan.price).toLocaleString()}`}
        </p>
        <p className="text-[10px] sm:text-xs text-gray-500">{plan.duration_days} days · Order {plan.ordering}</p>
        {plan.description && <p className="text-xs text-gray-600 mt-1">{plan.description}</p>}
      </div>          {allHighlights.length > 0 && (
        <>
          <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-gray-400">What's Included</p>
          <ul className="space-y-0.5 sm:space-y-1">
            {(isExpanded ? allHighlights : allHighlights.slice(0, 7)).map(h => {
              const label = h.key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
              return (
                <li key={`${h.type}-${h.key}`} className="text-[10px] sm:text-xs text-gray-600 flex items-center gap-1.5">
                  {h.type === 'feature'
                    ? <CheckCircle2 size={9} color={accent} className="shrink-0" />
                    : <XCircle size={9} color="#9ca3af" className="shrink-0" />
                  }
                  {h.isBool
                    ? <span>{label}</span>
                    : h.isUnlimited
                      ? <><span className="font-medium">{label}:</span> <span className="text-green-600 font-semibold">Unlimited</span></>
                      : <><span className="font-medium">{label}:</span> {h.value}</>
                  }
                </li>
              );
            })}
          </ul>
          {allHighlights.length > 7 && (
            <button
              onClick={onToggleExpand}
              className="mt-1.5 text-[10px] sm:text-[11px] font-semibold text-[#513012] underline hover:no-underline transition"
            >
              {isExpanded ? 'Show less' : `+${allHighlights.length - 7} more…`}
            </button>
          )}
        </>
      )}



      <div className="flex gap-1.5 sm:gap-2 mt-auto pt-2 border-t border-gray-100">
        <button
          onClick={() => onToggleActive(plan)}
          className="flex-1 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-[10px] sm:text-xs font-semibold border border-gray-200 hover:bg-gray-50 text-gray-600 transition"
        >
          {plan.is_active ? 'Deactivate' : 'Activate'}
        </button>
        <button
          onClick={() => onEdit(plan)}
          className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl border border-gray-200 hover:bg-gray-50 transition"
        >
          <Pencil size={13} className="text-gray-600" />
        </button>
        <button
          onClick={() => onDelete(plan)}
          className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl border border-red-100 hover:bg-red-50 transition"
        >
          <Trash2 size={13} className="text-red-400" />
        </button>
      </div>
    </div>
  );
}

export default function SuperAdminPlansPage() {
  const [plans,         setPlans]         = useState<Plan[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState('');
  const [refreshing,    setRefreshing]    = useState(false);
  const [editPlan,      setEditPlan]      = useState<Plan | null | undefined>(undefined);
  const [expandedPlans, setExpandedPlans] = useState<Set<number>>(new Set());

  const toggleExpand = (planId: number) => {
    setExpandedPlans(prev => {
      const next = new Set(prev);
      if (next.has(planId)) next.delete(planId);
      else next.add(planId);
      return next;
    });
  };

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await plansApi.list('ordering=ordering&page_size=50');
      setPlans(res.results);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load plans.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDelete = async (plan: Plan) => {
    if (!confirm(`Delete "${plan.name}"? This cannot be undone.`)) return;
    try {
      await plansApi.delete(plan.id);
      setPlans(prev => prev.filter(p => p.id !== plan.id));
    } catch (e: any) {
      alert(e.message || 'Delete failed.');
    }
  };

  const handleToggleActive = async (plan: Plan) => {
    try {
      const updated = await plansApi.patch(plan.id, { is_active: !plan.is_active });
      setPlans(prev => prev.map(p => p.id === plan.id ? updated : p));
    } catch (e: any) {
      alert(e.message || 'Update failed.');
    }
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012]">
            Subscription Plans
          </h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Create and manage pricing plans</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => load(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm border border-gray-200 hover:bg-gray-50 transition"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden xs:inline">Refresh</span>
          </button>
          <button
            onClick={() => setEditPlan(null)}
            className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold"
            style={{ background: '#513012', color: '#fff' }}
          >
            <Plus size={14} /> <span className="hidden xs:inline">New Plan</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 sm:p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs sm:text-sm">{error}</div>
      )}

      {loading ? (
        <div className="flex justify-center py-12 sm:py-16">
          <div className="w-8 h-8 border-4 border-[#513012] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : plans.length === 0 ? (
        <div className="text-center py-12 sm:py-16 text-gray-500">
          <Crown size={32} className="mx-auto mb-3 opacity-20" />
          <p className="font-medium text-sm mb-4">No plans yet</p>
          <button
            onClick={() => setEditPlan(null)}
            className="px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl text-xs sm:text-sm font-bold"
            style={{ background: '#513012', color: '#fff' }}
          >
            Create your first plan
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-5">
          {plans.map(plan => (
            <PlanCard
              key={plan.id}
              plan={plan}
              onEdit={p => setEditPlan(p)}
              onDelete={handleDelete}
              onToggleActive={handleToggleActive}
              isExpanded={expandedPlans.has(plan.id)}
              onToggleExpand={() => toggleExpand(plan.id)}
            />
          ))}
        </div>
      )}

      {editPlan !== undefined && (
        <PlanFormModal
          initial={editPlan}
          onClose={() => setEditPlan(undefined)}
          onSaved={() => load(true)}
        />
      )}
    </div>
  );
}