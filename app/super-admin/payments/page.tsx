'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle2, Clock, XCircle, RefreshCw, Search,
  DollarSign, Loader2, X, Eye,
  ThumbsUp, ThumbsDown, Plus, ChevronDown, ChevronUp, AlertCircle,
} from 'lucide-react';
import Image from "next/image";
import { apiFetch } from '@/lib/api';
import { useMarkNotificationsRead } from '@/hooks/useMarkNotificationsRead';
import { Skeleton } from '@/components/ui/skeleton';
import { fmtDate, fmtMoney, getPageNumbers } from '@/lib/utils';

async function apiGet<T>(path: string): Promise<T> {
  const res = await apiFetch(path);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.detail ?? data?.errors?.detail ?? data?.message ?? 'Request failed');
  }
  return res.json();
}

async function apiPost<T>(path: string, body: Record<string, any>): Promise<T> {
  const res = await apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.detail ?? data?.errors?.detail ?? data?.message ?? 'Request failed');
  }
  return res.json();
}

interface PaymentRequest {
  id: number;
  restaurant: number;
  restaurant_name?: string;
  plan: number;
  plan_detail?: { id: number; name: string; price: string; duration_days: number; is_trial: boolean };
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';
  amount: string;
  discount_amount: string;
  final_amount: string;
  payment_instructions: any;
  transaction_reference: string;
  payment_note: string;
  proof_image_url: string | null;
  uploaded_at: string | null;
  verified_at: string | null;
  admin_notes: string;
  created_on: string;
}

interface Restaurant { id: number; name: string; }



const STATUS_CFG = {
  pending:   { bg: '#fef3e2', color: '#b45309', icon: <Clock size={11} />,        label: 'Pending'   },
  approved:  { bg: '#f0faf4', color: '#16a34a', icon: <CheckCircle2 size={11} />, label: 'Approved'  },
  rejected:  { bg: '#fef2f2', color: '#dc2626', icon: <XCircle size={11} />,      label: 'Rejected'  },
  expired:   { bg: '#f3f4f6', color: '#6b7280', icon: <XCircle size={11} />,      label: 'Expired'   },
  cancelled: { bg: '#f3f4f6', color: '#6b7280', icon: <XCircle size={11} />,      label: 'Cancelled' },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_CFG[status as keyof typeof STATUS_CFG] ?? STATUS_CFG.pending;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
      style={{ background: s.bg, color: s.color }}>{s.icon} {s.label}</span>
  );
}

// Mobile Card Component
function PaymentMobileCard({ 
  payment, 
  onAction,
  expanded,
  setExpanded 
}: { 
  payment: PaymentRequest; 
  onAction: (p: PaymentRequest, a: 'approve' | 'reject') => void;
  expanded: boolean;
  setExpanded: (v: boolean) => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm text-gray-700">#{payment.id}</span>
            <span className="text-xs text-gray-400">{fmtDate(payment.created_on)}</span>
          </div>
          <h3 className="font-semibold text-sm text-gray-800 mt-0.5">
            {payment.restaurant_name ?? `Restaurant #${payment.restaurant}`}
          </h3>
        </div>
        <StatusBadge status={payment.status} />
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs mb-2">
        <div>
          <span className="text-gray-500">Plan:</span>
          <span className="ml-1 text-gray-700">{payment.plan_detail?.name ?? `Plan #${payment.plan}`}</span>
        </div>
        <div>
          <span className="text-gray-500">Amount:</span>
          <span className="ml-1 font-bold text-[#513012]">{fmtMoney(payment.final_amount)}</span>
        </div>
        <div className="col-span-2">
          <span className="text-gray-500">Proof:</span>
          {payment.proof_image_url ? (
            <a href={payment.proof_image_url} target="_blank" rel="noopener noreferrer"
              className="ml-1 inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
              style={{ background: '#eff6ff', color: '#1d4ed8' }}>
              <Eye size={11} /> View
            </a>
          ) : (
            <span className="ml-1 text-gray-300">No proof</span>
          )}
        </div>
      </div>

      {payment.status === 'pending' && (
        <div className="flex gap-2 mt-2 pt-2 border-t border-gray-100">
          <button 
            onClick={() => onAction(payment, 'approve')}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
            style={{ background: '#f0faf4', color: '#16a34a', border: '1px solid rgba(22,163,74,0.3)' }}>
            <ThumbsUp size={11} /> Approve
          </button>
          <button 
            onClick={() => onAction(payment, 'reject')}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
            style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.2)' }}>
            <ThumbsDown size={11} /> Reject
          </button>
        </div>
      )}

      {payment.admin_notes && payment.status !== 'pending' && (
        <p className="text-xs text-gray-500 italic mt-2 pt-2 border-t border-gray-100">
          "{payment.admin_notes}"
        </p>
      )}

      <button
        onClick={() => setExpanded(!expanded)}
        className="mt-2 w-full flex items-center justify-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition"
      >
        {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        {expanded ? 'Hide Details' : 'Show Details'}
      </button>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-gray-100" style={{ background: '#fdf6ec', borderRadius: '8px', padding: '12px' }}>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="font-bold uppercase tracking-widest text-gray-500 mb-0.5">TXN Reference</p>
              <p className="text-gray-600 font-mono">{payment.transaction_reference || '—'}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-widest text-gray-500 mb-0.5">Customer Note</p>
              <p className="text-gray-600">{payment.payment_note || '—'}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-widest text-gray-500 mb-0.5">Uploaded At</p>
              <p className="text-gray-600">{fmtDate(payment.uploaded_at)}</p>
            </div>
            <div>
              <p className="font-bold uppercase tracking-widest text-gray-500 mb-0.5">Admin Notes</p>
              <p className="text-gray-600 italic">{payment.admin_notes || '—'}</p>
            </div>
            {payment.verified_at && (
              <div className="col-span-2">
                <p className="font-bold uppercase tracking-widest text-gray-500 mb-0.5">Verified At</p>
                <p className="text-gray-600">{fmtDate(payment.verified_at)}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function VerifyModal({ payment, action, onClose, onDone }: {
  payment: PaymentRequest;
  action: 'approve' | 'reject';
  onClose: () => void;
  onDone: () => void;
}) {
  const [notes, setNotes]     = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState('');
  const isApprove = action === 'approve';

  const handleSubmit = async () => {
    setSaving(true);
    setError('');
    try {
      const endpoint = isApprove
        ? `/api/v1/subscription/payments/${payment.id}/admin-verify/`
        : `/api/v1/subscription/payments/${payment.id}/admin-reject/`;

      const body: Record<string, any> = { admin_notes: notes.trim() || '' };
      if (isApprove && expiryDate) {
        body.custom_end_date = new Date(expiryDate).toISOString();
      }

      await apiPost(endpoint, body);
      onDone();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
      <div className="rounded-2xl sm:rounded-3xl w-full max-w-md bg-white overflow-y-auto pointer-events-auto"
        style={{ maxHeight: '90vh', boxShadow: '0 24px 64px rgba(0,0,0,0.15)' }}>
        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <h2 className="font-bold text-lg sm:text-xl text-gray-500">
              {isApprove ? '✅ Approve Payment' : '❌ Reject Payment'}
            </h2>
            <button onClick={onClose}><X size={20} className="text-gray-500" /></button>
          </div>

          <div className="rounded-xl p-3 sm:p-4 mb-4 text-xs sm:text-sm"
            style={{ background: '#f8f4f0', border: '1px solid rgba(184,147,106,0.25)' }}>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] sm:text-xs text-gray-500">Payment #</p>
                <p className="font-semibold">#{payment.id}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs text-gray-500">Restaurant</p>
                <p className="font-semibold text-sm">{payment.restaurant_name ?? `#${payment.restaurant}`}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs text-gray-500">Plan</p>
                <p className="font-semibold">{payment.plan_detail?.name ?? `Plan #${payment.plan}`}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs text-gray-500">Amount</p>
                <p className="font-bold" style={{ color: '#513012' }}>{fmtMoney(payment.final_amount)}</p>
              </div>
            </div>
            {payment.transaction_reference && (
              <div className="mt-2 pt-2 border-t border-gray-100">
                <p className="text-[10px] sm:text-xs text-gray-500">TXN Reference</p>
                <p className="font-mono text-xs break-all">{payment.transaction_reference}</p>
              </div>
            )}
            {payment.payment_note && (
              <div className="mt-2">
                <p className="text-[10px] sm:text-xs text-gray-500">Customer Note</p>
                <p className="text-xs">{payment.payment_note}</p>
              </div>
            )}
          </div>

          {payment.proof_image_url ? (
            <div className="mb-4">
              <p className="text-xs font-semibold mb-2" style={{ color: '#9a7458' }}>Payment Proof Screenshot</p>
              <Image 
                src={payment.proof_image_url} 
                alt="Payment proof"
                width={200}
                height={200}
                className="w-full rounded-xl object-contain border border-gray-100 cursor-pointer"
                style={{ maxHeight: 200 }}
                onClick={() => window.open(payment.proof_image_url!, '_blank')}
                unoptimized 
              />
              <p className="text-[10px] sm:text-xs text-gray-500 mt-1">Click to open full size</p>
            </div>
          ) : (
            <div className="mb-4 p-3 rounded-xl text-xs flex items-center gap-2"
              style={{ background: '#fef3e2', color: '#b45309' }}>
              <AlertCircle size={13} />
              No payment proof uploaded yet.
            </div>
          )}

          <div className="mb-4 sm:mb-5">
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
              Admin Notes {isApprove ? '(optional)' : <span style={{ color: '#dc2626' }}>* required</span>}
            </label>
            <textarea value={notes} onChange={(e) => { setNotes(e.target.value); setError(''); }}
              placeholder={isApprove
                ? 'e.g. Verified against bank statement. (optional)'
                : 'Reason for rejection — customer will see this message'}
              rows={3}
              className="w-full px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm outline-none resize-none border border-gray-200" />
          </div>

          {isApprove && (
            <div className="mb-4">
              <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
                Custom Expiry Date <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="datetime-local"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm outline-none border border-gray-200"
              />
              <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
                Leave empty to use the plan’s default duration ({payment.plan_detail?.duration_days ?? '—'} days).
              </p>
            </div>
          )}

          {isApprove && !payment.proof_image_url && (
            <div className="mb-4 p-3 rounded-xl text-xs"
              style={{ background: '#fef3e2', border: '1px solid rgba(180,83,9,0.2)', color: '#b45309' }}>
              ⚠️ No proof image uploaded. Are you sure you want to approve without proof?
            </div>
          )}

          {error && (
            <div className="mb-3 p-3 rounded-xl text-xs"
              style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.2)' }}>
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <button onClick={onClose}
              className="flex-1 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-semibold border border-gray-200 text-gray-600">
              Cancel
            </button>
            <button onClick={handleSubmit}
              disabled={saving || (!isApprove && !notes.trim())}
              className="flex-1 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
              style={{
                background: isApprove ? '#16a34a' : '#dc2626',
                color: '#fff',
                opacity: saving || (!isApprove && !notes.trim()) ? 0.7 : 1,
              }}>
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? 'Processing…' : isApprove ? 'Confirm Approval' : 'Confirm Rejection'}
            </button>
          </div>
        </div>
      </div>
      </div>
    </>
  );
}

function ManualActivateModal({ plans, restaurants, onClose, onDone }: {
  plans: { id: number; name: string; duration_days?: number }[];
  restaurants: Restaurant[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [restaurantId, setRestaurantId] = useState('');
  const [planId, setPlanId]             = useState('');
  const [notes, setNotes]               = useState('');
  const [unlimited, setUnlimited]       = useState(false);
  const [expiryDate, setExpiryDate]     = useState('');
  const [saving, setSaving]             = useState(false);
  const [error, setError]               = useState('');

  const selectedPlan = plans.find(p => String(p.id) === planId);

  const handleSubmit = async () => {
    if (!restaurantId || !planId) return;
    setSaving(true);
    setError('');
    try {
      const body: Record<string, any> = {
        restaurant: parseInt(restaurantId),
        plan: parseInt(planId),
        notes,
        unlimited,
      };
      if (expiryDate) {
        body.custom_end_date = new Date(expiryDate).toISOString();
      }
      await apiPost('/api/v1/subscription/admin/subscriptions/manual-activate/', body);
      onDone();
      onClose();
    } catch (e: any) {
      setError(e.message || 'Failed to activate.');
    } finally {
      setSaving(false);
    }
  };

  const inputCls = "w-full px-3 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm outline-none border border-gray-200 bg-white";

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
      <div className="rounded-2xl sm:rounded-3xl w-full max-w-md bg-white overflow-y-auto pointer-events-auto"
        style={{ maxHeight: '90vh', boxShadow: '0 24px 64px rgba(0,0,0,0.15)' }}>
        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <h2 className="font-bold text-lg sm:text-xl text-gray-500">
              Manual Activation
            </h2>
            <button onClick={onClose}><X size={20} className="text-gray-500" /></button>
          </div>

          <div className="space-y-3 sm:space-y-4">
            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
                Restaurant <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)} className={inputCls}>
                <option value="">Select restaurant…</option>
                {restaurants.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
                Plan <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <select value={planId} onChange={(e) => setPlanId(e.target.value)} className={inputCls}>
                <option value="">Select plan…</option>
                {plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>Notes</label>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Activated after offline confirmation."
                rows={3} className={`${inputCls} resize-none`} />
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <button type="button" onClick={() => setUnlimited(u => !u)}
                className="w-10 h-5 rounded-full transition-all relative shrink-0"
                style={{ background: unlimited ? '#513012' : '#d1d5db' }}>
                <span className="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all"
                  style={{ left: unlimited ? '1.25rem' : '0.125rem' }} />
              </button>
              <span className="text-xs sm:text-sm text-gray-600">Unlimited access (no expiry)</span>
            </label>
            {!unlimited && (
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
                  Custom Expiry Date <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <input
                  type="datetime-local"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm outline-none border border-gray-200 bg-white"
                />
                {selectedPlan && (
                  <p className="text-[10px] sm:text-xs text-gray-400 mt-1">
                    Leave empty to use the plan’s default duration ({selectedPlan.duration_days ?? '—'} days).
                  </p>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="mt-3 p-3 rounded-xl text-xs"
              style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.2)' }}>
              {error}
            </div>
          )}

          <div className="flex gap-3 mt-5 sm:mt-6">
            <button onClick={onClose}
              className="flex-1 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-semibold border border-gray-200 text-gray-600">
              Cancel
            </button>
            <button onClick={handleSubmit} disabled={saving || !restaurantId || !planId}
              className="flex-1 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
              style={{ background: '#513012', color: '#fff',
                opacity: saving || !restaurantId || !planId ? 0.7 : 1 }}>
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? 'Activating…' : 'Activate Plan'}
            </button>
          </div>
        </div>
      </div>
      </div>
    </>
  );
}

function PaymentRow({ payment, onAction }: {
  payment: PaymentRequest;
  onAction: (p: PaymentRequest, a: 'approve' | 'reject') => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <tr className="hover:bg-gray-50 cursor-pointer transition-colors border-b border-gray-100"
        onClick={() => setExpanded(p => !p)}>
        <td className="py-4 px-4">
          <p className="font-mono font-bold text-sm text-gray-700">#{payment.id}</p>
          <p className="text-xs text-gray-500">{fmtDate(payment.created_on)}</p>
        </td>
        <td className="py-4 px-4">
          <p className="font-semibold text-sm text-gray-800">
            {payment.restaurant_name ?? `Restaurant #${payment.restaurant}`}
          </p>
        </td>
        <td className="py-4 px-4">
          <p className="text-sm text-gray-700">{payment.plan_detail?.name ?? `Plan #${payment.plan}`}</p>
          <p className="text-xs text-gray-500">{payment.plan_detail?.duration_days ?? '—'} days</p>
        </td>
        <td className="py-4 px-4">
          <p className="font-bold text-sm" style={{ color: '#513012' }}>{fmtMoney(payment.final_amount)}</p>
          {parseFloat(payment.discount_amount || '0') > 0 && (
            <p className="text-xs text-green-600">-{fmtMoney(payment.discount_amount)}</p>
          )}
        </td>
        <td className="py-4 px-4"><StatusBadge status={payment.status} /></td>
        <td className="py-4 px-4">
          {payment.proof_image_url
            ? <a href={payment.proof_image_url} target="_blank" rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ background: '#eff6ff', color: '#1d4ed8' }}>
                <Eye size={11} /> View
              </a>
            : <span className="text-xs text-gray-300">No proof</span>
          }
        </td>
        <td className="py-4 px-4" onClick={(e) => e.stopPropagation()}>
          {payment.status === 'pending' && (
            <div className="flex gap-2">
              <button onClick={() => onAction(payment, 'approve')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
                style={{ background: '#f0faf4', color: '#16a34a', border: '1px solid rgba(22,163,74,0.3)' }}>
                <ThumbsUp size={11} /> Approve
              </button>
              <button onClick={() => onAction(payment, 'reject')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
                style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.2)' }}>
                <ThumbsDown size={11} /> Reject
              </button>
            </div>
          )}
          {payment.admin_notes && payment.status !== 'pending' && (
            <p className="text-xs text-gray-500 italic max-w-[160px] truncate" title={payment.admin_notes}>
              &quot;{payment.admin_notes}&quot;
            </p>
          )}
        </td>
        <td className="py-4 px-4">
          {expanded ? <ChevronUp size={14} className="text-gray-500" /> : <ChevronDown size={14} className="text-gray-500" />}
        </td>
      </tr>

      {expanded && (
        <tr style={{ background: '#fdf6ec', borderLeft: '3px solid #e3b873' }}>
          <td colSpan={8} className="px-6 py-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">TXN Reference</p>
                <p className="text-gray-600 font-mono text-xs break-all">{payment.transaction_reference || '—'}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Customer Note</p>
                <p className="text-gray-600 text-xs">{payment.payment_note || '—'}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Uploaded At</p>
                <p className="text-gray-600 text-xs">{fmtDate(payment.uploaded_at)}</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Admin Notes</p>
                <p className="text-gray-600 text-xs italic">{payment.admin_notes || '—'}</p>
              </div>
              {payment.verified_at && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest mb-1 text-gray-500">Verified At</p>
                  <p className="text-gray-600 text-xs">{fmtDate(payment.verified_at)}</p>
                </div>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

type FilterStatus = 'all' | 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';

export default function SuperAdminPaymentsPage() {
  const [payments,    setPayments]    = useState<PaymentRequest[]>([]);
  const [plans,       setPlans]       = useState<{ id: number; name: string }[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [error,       setError]       = useState('');
  const [search,      setSearch]      = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter,      setFilter]      = useState<FilterStatus>('pending');
  const [page,        setPage]        = useState(1);
  const [total,       setTotal]       = useState(0);
  const [mobileExpandedCard, setMobileExpandedCard] = useState<number | null>(null);
  const [statusCounts, setStatusCounts] = useState({ pending: 0, approved: 0, rejected: 0, expired: 0, cancelled: 0 });
  const [countsLoading, setCountsLoading] = useState(true);
  const PAGE_SIZE = 20;

  // Mark payment request notifications as read when visiting this page
  useMarkNotificationsRead(['payment_request_created']);

  const [verifyTarget, setVerifyTarget] = useState<{ payment: PaymentRequest; action: 'approve' | 'reject' } | null>(null);
  const [showManual,   setShowManual]   = useState(false);

  const loadStatusCounts = useCallback(async () => {
    setCountsLoading(true);
    try {
      const statuses = ['pending', 'approved', 'rejected', 'expired', 'cancelled'] as const;
      const counts = await Promise.all(
        statuses.map(async (s) => {
          const res = await apiGet<{ count: number }>(
            `/api/v1/subscription/payments/?status=${s}&page_size=1`,
          );
          return [s, res.count ?? 0] as const;
        })
      );
      setStatusCounts(Object.fromEntries(counts) as typeof statusCounts);
    } catch {
      // Silently ignore
    } finally {
      setCountsLoading(false);
    }
  }, []);

  const loadPayments = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: String(PAGE_SIZE),
        ...(filter !== 'all' ? { status: filter } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      });
      const data = await apiGet<{ count: number; results: PaymentRequest[] }>(
        `/api/v1/subscription/payments/?${params}`,
      );
      setPayments(data.results ?? []);
      setTotal(data.count ?? 0);
      setError('');
    } catch (e: any) {
      setError(e.message || 'Failed to load payments.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, filter, debouncedSearch]);

  // Debounce search input to avoid firing on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => { loadPayments(); }, [loadPayments]);
  useEffect(() => { loadStatusCounts(); }, [loadStatusCounts]);
  // Lazy-load meta only when manual activation modal opens
  const loadMetaIfNeeded = useCallback(async () => {
    if (plans.length > 0 && restaurants.length > 0) return; // already loaded
    try {
      const [plansData, restData] = await Promise.all([
        apiGet<{ results: { id: number; name: string }[] }>('/api/v1/subscription/plans/?page_size=50'),
        apiGet<{ results: Restaurant[] } | Restaurant[]>('/api/v1/restaurant/?page_size=200'),
      ]);
      setPlans(plansData.results ?? []);
      const rList = Array.isArray(restData) ? restData : (restData as any).results ?? [];
      setRestaurants(rList);
    } catch (e) {
      console.warn('Could not load meta:', e);
    }
  }, [plans.length, restaurants.length]);

  const { pending: pendingCount, approved: approvedCount } = statusCounts;
  const approvedRevenue = payments
    .filter(p => p.status === 'approved')
    .reduce((sum, p) => sum + parseFloat(p.final_amount || '0'), 0);

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-primary">
            Payment Requests
          </h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Review and approve restaurant subscription payments</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => loadPayments(true)} disabled={refreshing}
            className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm border border-gray-200 hover:bg-gray-50">
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden xs:inline">Refresh</span>
          </button>
          <button onClick={() => { setShowManual(true); loadMetaIfNeeded(); }}
            className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold"
            style={{ background: '#513012', color: '#fff' }}>
            <Plus size={14} /> <span className="hidden xs:inline">Manual Activate</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      {(loading || countsLoading) ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-5 border border-gray-100 shadow-sm">
              <Skeleton className="h-2 sm:h-3 w-12 sm:w-16 bg-gray-200 mb-1" />
              <Skeleton className="h-5 sm:h-7 w-16 sm:w-20 bg-gray-200" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {[
            { label: 'Total',    value: total,                                  color: '#513012' },
            { label: 'Pending',  value: pendingCount,                           color: '#b45309' },
            { label: 'Approved', value: approvedCount, color: '#16a34a' },
            { label: 'Revenue (page)',  value: `Rs. ${approvedRevenue.toLocaleString()}`, color: '#7e22ce' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-5 border border-gray-100 shadow-sm">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-gray-500 mb-0.5">{label}</p>
              <p className="text-base sm:text-xl md:text-2xl font-bold" style={{ color }}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="p-3 sm:p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs sm:text-sm">{error}</div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input type="text" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search payments…"
            className="w-full pl-8 sm:pl-9 pr-3 sm:pr-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm border border-gray-200 outline-none bg-white" />
        </div>
        <div className="flex gap-0.5 sm:gap-1 p-1 rounded-xl bg-gray-100 flex-wrap overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
          {(['all', 'pending', 'approved', 'rejected', 'expired', 'cancelled'] as FilterStatus[]).map(s => {
            const count = s === 'all' ? undefined : statusCounts[s];
            return (
            <button key={s} onClick={() => { setFilter(s); setPage(1); }}
              className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold capitalize transition-all whitespace-nowrap"
              style={filter === s ? { background: '#513012', color: '#fff' } : { color: '#6b7280' }}>
              {s}{typeof count === 'number' && count > 0
                ? <span className="ml-0.5 sm:ml-1 px-1 py-0.5 rounded-full text-[9px] sm:text-xs font-bold"
                    style={{ background: filter === s ? 'rgba(255,255,255,0.25)' : '#e5e7eb', color: filter === s ? '#fff' : '#6b7280' }}>{count}</span>
                : null}
            </button>
            );
          })}
        </div>
      </div>

      {/* Table / Cards */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <h2 className="font-semibold text-sm sm:text-base text-gray-800">
            {filter === 'all' ? 'All Payments' : `${filter.charAt(0).toUpperCase() + filter.slice(1)} Payments`}
            <span className="text-xs sm:text-sm font-normal text-gray-500 ml-2">({total})</span>
          </h2>
          <p className="text-[10px] sm:text-xs text-gray-500">Click row to expand · View proof before approving</p>
        </div>

        {loading ? (
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
                  {['ID / Date', 'Restaurant', 'Plan', 'Amount', 'Status', 'Proof', 'Actions', ''].map((h, i) => (
                    <th key={i} className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">
                      <Skeleton className="h-3 w-12 sm:w-16 bg-gray-200" />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...Array(5)].map((_, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-12 sm:w-16 bg-gray-200" />
                      <Skeleton className="h-3 w-16 sm:w-20 mt-1 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-24 sm:w-32 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-20 sm:w-24 bg-gray-200" />
                      <Skeleton className="h-3 w-12 sm:w-16 mt-1 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-16 sm:w-20 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-6 w-16 sm:w-20 rounded-full bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-6 w-12 sm:w-16 bg-gray-200" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex gap-2">
                        <Skeleton className="h-8 w-16 sm:w-20 bg-gray-200" />
                        <Skeleton className="h-8 w-16 sm:w-20 bg-gray-200" />
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <Skeleton className="h-4 w-4 sm:w-5 bg-gray-200" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : payments.length === 0 ? (
          <div className="text-center py-12 sm:py-16 text-gray-500">
            <DollarSign size={32} className="mx-auto mb-3 opacity-20" />
            <p className="font-medium text-sm">No {filter === 'all' ? '' : filter} payments found</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
                    {['ID / Date', 'Restaurant', 'Plan', 'Amount', 'Status', 'Proof', 'Actions', ''].map(h => (
                      <th key={h} className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payments.map(p => (
                    <PaymentRow key={p.id} payment={p}
                      onAction={(payment, action) => setVerifyTarget({ payment, action })} />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden p-3">
              {payments.map(p => (
                <PaymentMobileCard
                  key={p.id}
                  payment={p}
                  onAction={(payment, action) => setVerifyTarget({ payment, action })}
                  expanded={mobileExpandedCard === p.id}
                  setExpanded={(v) => setMobileExpandedCard(v ? p.id : null)}
                />
              ))}
            </div>

            {/* Pagination */}
            {total > PAGE_SIZE && (() => {
              const totalPages = Math.ceil(total / PAGE_SIZE);
              return (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3 sm:px-5 py-3 sm:py-4 border-t border-gray-100">
                  <p className="text-[10px] sm:text-xs text-gray-500 order-2 sm:order-1">
                    Page {page} of {totalPages} · {total} results
                  </p>
                  <div className="flex items-center gap-0.5 sm:gap-1 order-1 sm:order-2">
                    <button
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition"
                    >
                      ←
                    </button>

                    <div className="flex items-center gap-0.5">
                      {getPageNumbers(page, totalPages).map((p, i) =>
                        p === "…" ? (
                          <span key={`e-${i}`} className="px-1.5 text-xs text-gray-400 select-none">…</span>
                        ) : (
                          <button
                            key={p}
                            onClick={() => setPage(Number(p))}
                            className={`min-w-[28px] sm:min-w-[32px] px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg text-xs border transition ${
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
                      className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition"
                    >
                      →
                    </button>
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </div>

      {verifyTarget && (
        <VerifyModal
          payment={verifyTarget.payment}
          action={verifyTarget.action}
          onClose={() => setVerifyTarget(null)}
          onDone={() => { setVerifyTarget(null); loadPayments(true); loadStatusCounts(); window.dispatchEvent(new Event('payments-updated')); }}
        />
      )}

      {showManual && (
        <ManualActivateModal
          plans={plans}
          restaurants={restaurants}
          onClose={() => setShowManual(false)}
          onDone={() => { setShowManual(false); loadPayments(true); loadStatusCounts(); window.dispatchEvent(new Event('payments-updated')); }}
        />
      )}
    </div>
  );
}