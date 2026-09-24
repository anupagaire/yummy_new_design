'use client';

import { useState, useEffect, useCallback } from 'react';

import {
  CheckCircle2, Clock, XCircle, Crown, Zap, Gift,
  Tag, ArrowRight, Upload, Loader2, X, Check, RefreshCw, AlertCircle, Trash2,
} from 'lucide-react';
import Image from "next/image";
import { apiFetch } from '@/lib/api';
import { useMarkNotificationsRead } from '@/hooks/useMarkNotificationsRead';

async function get<T>(path: string): Promise<T> {
  const res = await apiFetch(path);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail ?? data?.errors?.detail ?? data?.message ?? JSON.stringify(data));
  return data as T;
}

async function post<T>(path: string, body: Record<string, any>): Promise<T> {
  const res = await apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail ?? data?.errors?.detail ?? data?.message ?? JSON.stringify(data));
  return data as T;
}

async function postForm<T>(path: string, fd: FormData): Promise<T> {
  const res = await apiFetch(path, {
    method: 'POST',
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail ?? data?.errors?.detail ?? data?.message ?? JSON.stringify(data));
  return data as T;
}

interface Plan {
  id: number;
  code: string;
  name: string;
  description: string;
  price: string;
  duration_days: number;
  features: Record<string, any> | string;
  limits: Record<string, any> | string;
  is_trial: boolean;
  is_active: boolean;
  ordering: number;
}

interface PromoResult {
  valid: boolean;
  code: string;
  discount_amount: string;
  final_amount: string;
}

interface PaymentStatus {
  id: number;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';
  amount: string;
  final_amount: string;
  admin_notes: string;
  plan_detail?: { name: string };
  created_on: string;
  verified_at: string | null;
}

interface LimitUsageEntry {
  limit: number | null;
  used: number;
  reached: boolean;
  label: string;
  message: string | null;
}

interface CurrentSub {
  is_active: boolean;
  message: string | null;
  current_subscription: {
    id: number;
    status: string;
    start_date: string;
    end_date: string;
    plan: { name: string; code: string };
  } | null;
  latest_subscription: {
    id: number;
    status: string;
    start_date: string;
    end_date: string | null;
    plan: { name: string; code: string };
  } | null;
  // True once the restaurant has ever been granted a trial (backend-driven).
  trial_used?: boolean;
  // Plan-limit enforcement fields (added by get_restriction_state).
  limits_usage?: Record<string, LimitUsageEntry> | null;
  order_limit_reached?: boolean;
  restricted?: boolean;
  order_limit_reset_date?: string | null;
  limit_plan_name?: string | null;
  limit_used?: number;
  limit_value?: number;
}
function planAccent(plan: Plan) {
  if (plan.is_trial) return '#16a34a';
  return parseFloat(plan.price) < 2000 ? '#1d4ed8' : '#7e22ce';
}
function planIcon(plan: Plan) {
  if (plan.is_trial) return <Gift size={18} />;
  return parseFloat(plan.price) < 2000 ? <Zap size={18} /> : <Crown size={18} />;
}
function durationLabel(days: number) {
  if (days <= 31) return '1 Month';
  if (days <= 93) return '3 Months';
  if (days <= 186) return '6 Months';
  if (days <= 370) return '1 Year';
  return `${days} Days`;
}

/** A plan whose term hasn't begun yet — its dates are still in the future. */
function startsLater(d?: string | null) {
  return !!d && new Date(d).getTime() > Date.now();
}
function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-NP', { year: 'numeric', month: 'short', day: 'numeric' });
}
/**
 * Merge features + limits into a single human-readable list.
 * - Boolean true → capitalized label (e.g. "QR Ordering")
 * - Number/string → "Label: value" (e.g. "Max Tables: 50")
 * - None/unlimited → "Label: Unlimited"
 * - falsy values → skipped
 */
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

/**
 * Labels for keys whose raw form is not what a customer should read.
 *
 * Every other key falls back to title-casing it (`max_tables` → "Max Tables"),
 * which is fine for a limit but turns a module gate into "Cctv Enabled".
 */
const PLAN_LIMIT_LABELS: Record<string, string> = {
  cctv_enabled: 'CCTV cameras',
};

function planHighlights(plan: { features: Record<string, any> | string | null; limits: Record<string, any> | string | null }): string[] {
  const result: string[] = [];

  const features = parseKeyValuePairs(plan.features);
  const limits = parseKeyValuePairs(plan.limits);
  const all = [
    ...features.map(f => ({ ...f, type: 'feature' as const })),
    ...limits.map(l => ({ ...l, type: 'limit' as const })),
  ];

  for (const item of all) {
    const label =
      PLAN_LIMIT_LABELS[item.key] ??
      item.key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    const raw = item.value.trim();
    const lower = raw.toLowerCase();

    // null / None / empty / '-' → Unlimited
    if (raw === '' || raw === '-' || lower === 'null' || lower === 'none') {
      result.push(`${label}: Unlimited`);
      continue;
    }
    // Boolean true → the feature name on its own ("Analytics Dashboard")
    if (raw === 'true') {
      result.push(label);
      continue;
    }
    // Boolean false → skip entirely (a "Analytics: false" row is noise, and
    // the docstring above promises falsy values are skipped)
    if (raw === 'false') {
      continue;
    }
    // Numbers → format with thousands separators ("Max Tables: 1,000")
    const num = Number(raw);
    if (raw !== '' && Number.isFinite(num) && !/[a-zA-Z]/.test(raw)) {
      result.push(`${label}: ${num.toLocaleString()}`);
      continue;
    }
    // Everything else → "Label: value"
    result.push(`${label}: ${raw}`);
  }

  return result;
}

function ConfirmCancelModal({ onClose, onConfirm, cancelling }: {
  onClose: () => void;
  onConfirm: () => void;
  cancelling: boolean;
}) {
  return (
    <>
      <div className="fixed inset-0 z-50" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} onClick={onClose} />
      <div className="fixed z-50 rounded-3xl overflow-hidden w-full max-w-sm bg-[#fffdf8]"
        style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          border: '1px solid rgba(220,38,38,0.3)', boxShadow: '0 24px 64px rgba(0,0,0,0.15)' }}>
        <div className="p-6 text-center">
          <div className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center"
            style={{ background: '#fef2f2' }}>
            <Trash2 size={24} style={{ color: '#dc2626' }} />
          </div>
          <h2 className="font-bold text-xl mb-2" style={{ color: '#513012' }}>Cancel Payment Request?</h2>
          <p className="text-sm mb-6" style={{ color: '#9a7458' }}>
            This will cancel your payment request. You can still choose a different plan afterwards.
          </p>
          <div className="flex gap-3">
            <button onClick={onClose} disabled={cancelling}
              className="flex-1 py-3 rounded-2xl font-bold text-sm"
              style={{ background: '#fdf6ec', color: '#513012', border: '1.5px solid rgba(184,147,106,0.35)',
                opacity: cancelling ? 0.6 : 1 }}>
              Keep Request
            </button>
            <button onClick={onConfirm} disabled={cancelling}
              className="flex-1 py-3 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
              style={{ background: cancelling ? '#fca5a5' : '#dc2626', color: '#fff',
                opacity: cancelling ? 0.7 : 1 }}>
              {cancelling && <Loader2 size={14} className="animate-spin" />}
              {cancelling ? 'Cancelling…' : 'Yes, Cancel'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

function ResubmitModal({ paymentId, planName, onClose, onSuccess }: {
  paymentId: number;
  planName: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [txRef, setTxRef] = useState('');
  const [note, setNote] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setProofFile(f);
    setProofPreview(URL.createObjectURL(f));
  };

  const handleResubmit = async () => {
    if (!proofFile || !txRef.trim()) {
      setError('Please upload a payment screenshot and enter the transaction reference.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('proof_image', proofFile);
      fd.append('transaction_reference', txRef.trim());
      if (note.trim()) fd.append('payment_note', note.trim());
      await postForm(`/api/v1/subscription/payments/${paymentId}/resubmit/`, fd);
      onSuccess();
    } catch (e: any) {
      setError(e.message || 'Failed to resubmit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} onClick={onClose} />
      <div className="fixed z-50 rounded-3xl overflow-y-auto w-full max-w-md bg-[#fffdf8]"
        style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)', maxHeight: '90vh',
          border: '1px solid rgba(184,147,106,0.3)', boxShadow: '0 24px 64px rgba(0,0,0,0.15)' }}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-bold text-xl" style={{ color: '#513012' }}>Fix & Resubmit Payment</h2>
              <p className="text-xs text-secondary mt-0.5">{planName} · Payment #{paymentId}</p>
            </div>
            <button onClick={onClose}><X size={20} className="text-secondary" /></button>
          </div>

          <div className="rounded-xl p-4 mb-5 text-xs space-y-1"
            style={{ background: '#fef3e2', border: '1px solid rgba(180,83,9,0.2)', color: '#92400e' }}>
            <p className="font-bold">📋 What to fix:</p>
            <p>1. Upload your payment screenshot</p>
            <p>2. Enter the correct transaction reference</p>
            <p>3. Submit — our team will re-review</p>
          </div>

          <div className="mb-4">
            <label className="text-xs font-semibold mb-1 flex items-center gap-1" style={{ color: '#9a7458' }}>
              Payment Screenshot <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <label className="flex flex-col items-center justify-center w-full rounded-xl cursor-pointer"
              style={{ border: `2px dashed ${proofFile ? '#16a34a' : 'rgba(184,147,106,0.4)'}`,
                background: proofFile ? '#f0faf4' : '#fdf6ec', minHeight: 96 }}>
              <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
              {proofPreview
                ? <Image src={proofPreview} alt="proof" width={200} height={200}
                    className="rounded-lg object-cover" style={{ maxHeight: 140, maxWidth: '100%' }} />
                : <div className="flex flex-col items-center py-4 gap-2">
                    <Upload size={20} style={{ color: '#b8936a' }} />
                    <p className="text-xs text-secondary">Click to upload screenshot</p>
                    <p className="text-xs text-gray-300">JPG, PNG, WEBP — max 5MB</p>
                  </div>
              }
            </label>
            {proofFile && <p className="text-xs mt-1" style={{ color: '#16a34a' }}>✓ {proofFile.name}</p>}
          </div>

          <div className="mb-4">
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
              Transaction Reference <span style={{ color: '#dc2626' }}>*</span>
            </label>
            <input type="text" value={txRef} onChange={(e) => setTxRef(e.target.value)}
              placeholder="eSewa TXN ID / Bank ref"
              className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: '#fdf6ec', border: '1px solid rgba(184,147,106,0.35)', color: '#E63946' }} />
          </div>

          <div className="mb-5">
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>Note (optional)</label>
            <textarea value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="Any info for our team…" rows={2}
              className="w-full px-4 py-2.5 rounded-xl text-sm outline-none resize-none"
              style={{ background: '#fdf6ec', border: '1px solid rgba(184,147,106,0.35)', color: '#E63946' }} />
          </div>

          {error && <p className="mb-3 text-sm text-center text-red-600">{error}</p>}
          <button onClick={handleResubmit} disabled={submitting || !proofFile || !txRef.trim()}
            className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2"
            style={{ background: submitting || !proofFile || !txRef.trim() ? '#b8936a' : '#513012', color: '#fdf6ec',
              opacity: !proofFile || !txRef.trim() ? 0.75 : 1, cursor: !proofFile || !txRef.trim() ? 'not-allowed' : 'pointer' }}>
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {submitting ? 'Resubmitting…' : 'Resubmit Payment Proof ✓'}
          </button>
        </div>
      </div>
    </>
  );
}

function EnterpriseInquiryModal({ plan, onClose, onSuccess }: {
  plan: Plan;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    try {
      await post('/api/v1/subscription/subscriptions/enterprise-inquiry/', {
        plan: plan.id,
        note: note.trim(),
      });
      onSuccess();
    } catch (e: any) {
      setError(e.message || 'Failed to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} onClick={onClose} />
      <div className="fixed z-50 rounded-3xl overflow-y-auto w-full max-w-md bg-[#fffdf8]"
        style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)', maxHeight: '90vh',
          border: '1px solid rgba(124,34,246,0.3)', boxShadow: '0 24px 64px rgba(0,0,0,0.15)' }}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: '#f3e8ff' }}>
                <Crown size={20} style={{ color: '#7e22ce' }} />
              </div>
              <div>
                <h2 className="font-bold text-xl" style={{ color: '#513012' }}>Enterprise Plan Inquiry</h2>
                <p className="text-xs text-secondary mt-0.5">{plan.name}</p>
              </div>
            </div>
            <button onClick={onClose}><X size={20} className="text-secondary" /></button>
          </div>

          <div className="rounded-2xl p-5 mb-5" style={{ background: '#f8f4f0', border: '1px solid rgba(184,147,106,0.25)' }}>
            <div className="flex items-center gap-2 mb-3">
              <Crown size={16} style={{ color: '#7e22ce' }} />
              <p className="font-bold text-sm" style={{ color: '#513012' }}>{plan.name}</p>
            </div>
            <div className="rounded-xl p-4 text-sm space-y-2" style={{ background: '#f3e8ff', border: '1px solid rgba(124,34,246,0.15)' }}>
              <p className="font-semibold" style={{ color: '#7e22ce' }}>✨ What happens next?</p>
              <ol className="text-xs space-y-1" style={{ color: '#6b21a8' }}>
                <li>1. Our team receives your inquiry instantly</li>
                <li>2. We&apos;ll contact you within 24 hours</li>
                <li>3. We&apos;ll discuss a custom plan tailored to your needs</li>
              </ol>
            </div>
          </div>

          <div className="mb-5">
            <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
              Anything you&apos;d like us to know? <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. We have 50+ tables and need advanced analytics..."
              rows={3}
              className="w-full px-4 py-2.5 rounded-xl text-sm outline-none resize-none"
              style={{ background: '#fdf6ec', border: '1px solid rgba(184,147,106,0.35)', color: '#513012' }} />
          </div>

          {error && <p className="mb-3 text-sm text-center text-red-600">{error}</p>}
          <button onClick={handleSubmit} disabled={submitting}
            className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2"
            style={{ background: submitting ? '#a855f7' : '#7e22ce', color: '#fff',
              opacity: submitting ? 0.7 : 1, cursor: submitting ? 'not-allowed' : 'pointer' }}>
            {submitting && <Loader2 size={16} className="animate-spin" />}
            {submitting ? 'Submitting...' : 'Submit Inquiry ✓'}
          </button>
        </div>
      </div>
    </>
  );
}

function PaymentStatusBanner({ statuses, currentSub, onRefresh, onResubmit, onCancel }: {
  statuses: PaymentStatus[];
  currentSub: CurrentSub | null;
  onRefresh: () => void;
  onResubmit: (payment: PaymentStatus) => void;
  onCancel: (paymentId: number) => void;
}) {
  if (!statuses.length) return null;

  const latest = statuses[0];
  const currentPlanName = currentSub?.current_subscription?.plan?.name;
  const paidPlanName = latest.plan_detail?.name;
  // Approved payment but current plan doesn't match → the paid plan expired
  // and the system fell back to a free plan
  const paidPlanExpired = currentPlanName && paidPlanName && currentPlanName !== paidPlanName;

  if (latest.status === 'approved') {
    if (paidPlanExpired) {
      return (
        <div className="rounded-2xl p-5 mb-6"
          style={{ background: '#fef3e2', border: '2px solid rgba(180,83,9,0.25)' }}>
          <div className="flex items-start gap-3">
            <AlertCircle size={20} style={{ color: '#b45309', flexShrink: 0, marginTop: 2 }} />
            <div className="flex-1">
              <p className="font-bold text-base" style={{ color: '#92400e' }}>⚠️ Subscription Expired</p>
              <p className="text-sm mt-1" style={{ color: '#92400e' }}>
                Your payment for <strong>{paidPlanName}</strong> was approved, but your subscription has expired.
              </p>
              <p className="text-xs mt-2" style={{ color: '#b45309' }}>
                Please renew your plan to regain full access to all features.
              </p>
              {latest.verified_at && (
                <p className="text-xs mt-1" style={{ color: '#b45309' }}>Originally verified on {fmtDate(latest.verified_at)}</p>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-2xl p-5 mb-6"
        style={{ background: '#f0faf4', border: '2px solid rgba(22,163,74,0.3)' }}>
        <div className="flex items-start gap-3">
          <CheckCircle2 size={20} style={{ color: '#16a34a', flexShrink: 0, marginTop: 2 }} />
          <div className="flex-1">
            <p className="font-bold text-base" style={{ color: '#166534' }}>✅ Payment Approved!</p>
            <p className="text-sm text-green-700 mt-1">
              Your payment for <strong>{paidPlanName ?? 'your plan'}</strong> has been verified.
              {currentPlanName && (
                <> Your current plan is <strong>{currentPlanName}</strong>.</>
              )}
            </p>
            {latest.admin_notes && (
              <div className="mt-2 text-xs p-2 rounded-lg" style={{ background: 'rgba(22,163,74,0.1)', color: '#166534' }}>
                Admin note: {latest.admin_notes}
              </div>
            )}
            {latest.verified_at && (
              <p className="text-xs text-green-600 mt-1">Verified on {fmtDate(latest.verified_at)}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (latest.status === 'rejected') {
    return (
      <div className="rounded-2xl p-5 mb-6"
        style={{ background: '#fef2f2', border: '2px solid rgba(220,38,38,0.3)' }}>
        <div className="flex items-start gap-3">
          <XCircle size={20} style={{ color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
          <div className="flex-1">
            <p className="font-bold text-base" style={{ color: '#991b1b' }}>❌ Payment Rejected</p>
            <p className="text-sm text-red-700 mt-1">
              Your payment request was rejected. Please try again with correct payment details.
            </p>
            {latest.admin_notes && (
              <div className="mt-2 text-sm p-3 rounded-lg font-medium"
                style={{ background: 'rgba(220,38,38,0.1)', color: '#991b1b' }}>
                Reason: &quot;{latest.admin_notes}&quot;
              </div>
            )}
            <p className="text-xs text-red-500 mt-2 mb-3">You can fix the missing details and resubmit, cancel this request, or choose a different plan below.</p>
            <div className="flex items-center gap-2">
              <button onClick={() => onResubmit(latest)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold"
                style={{ background: '#991b1b', color: '#fff' }}>
                <RefreshCw size={13} /> Fix & Resubmit
              </button>
              <button onClick={() => onCancel(latest.id)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold"
                style={{ background: '#fff', color: '#991b1b', border: '1.5px solid #fca5a5' }}>
                <Trash2 size={13} /> Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (latest.status === 'pending') {
    return (
      <div className="rounded-2xl p-5 mb-6"
        style={{ background: '#fef3e2', border: '2px solid rgba(180,83,9,0.25)' }}>
        <div className="flex items-start gap-3">
          <Clock size={20} style={{ color: '#b45309', flexShrink: 0, marginTop: 2 }} />
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="font-bold text-base" style={{ color: '#92400e' }}>⏳ Payment Under Review</p>
              <button onClick={onRefresh} className="p-1 rounded-lg hover:bg-accent-100">
                <RefreshCw size={13} style={{ color: '#b45309' }} />
              </button>
            </div>
            <p className="text-sm mt-1" style={{ color: '#92400e' }}>
              Payment #{latest.id} for <strong>{latest.plan_detail?.name ?? 'your plan'}</strong> — {parseFloat(latest.final_amount) > 0 ? `Rs. ${parseFloat(latest.final_amount).toLocaleString()} NPR` : 'Custom pricing — admin will confirm'}
            </p>
            <p className="text-xs mt-2" style={{ color: '#b45309' }}>
              Our team is verifying your payment. This usually takes a few hours. Hit refresh to check status.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
function PendingRequestsCard({ paymentStatus, onRefresh }: { 
  paymentStatus: PaymentStatus[]; 
  onRefresh: () => void;
}) {
  const pendingRequests = paymentStatus.filter(p => p.status === 'pending');
  
  // If no pending requests, show a message instead of nothing
  if (pendingRequests.length === 0) {
    return (
      <div className="rounded-2xl p-5 mb-6 bg-white" 
        style={{ border: '1px solid rgba(184,147,106,0.2)', boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-lg text-secondary">
            ⏳ Pending Requests
          </h2>
          <button onClick={onRefresh} className="p-1.5 rounded-lg hover:bg-gray-100">
            <RefreshCw size={14} className="text-secondary" />
          </button>
        </div>
        <div className="text-center py-8">
          <p className="text-secondary text-sm">No pending requests</p>
          <p className="text-xs text-secondary/60 mt-1">All your requests have been processed</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl p-5 mb-6 bg-white" 
      style={{ border: '2px solid rgba(180,83,9,0.25)', boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-lg" style={{ color: '#b45309' }}>
          ⏳ Pending Requests ({pendingRequests.length})
        </h2>
        <button onClick={onRefresh} className="p-1.5 rounded-lg hover:bg-gray-100">
          <RefreshCw size={14} className="text-secondary" />
        </button>
      </div>
      <div className="space-y-3">
        {pendingRequests.map((req) => (
          <div key={req.id} className="rounded-xl p-4" 
            style={{ background: '#fef3e2', border: '1px solid rgba(180,83,9,0.15)' }}>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Clock size={14} style={{ color: '#b45309' }} />
                  <p className="font-semibold text-sm" style={{ color: '#92400e' }}>
                    {req.plan_detail?.name || 'Plan Request'}
                  </p>
                </div>
                <p className="text-xs mt-1" style={{ color: '#92400e' }}>
                  Request ID: #{req.id} · Submitted: {fmtDate(req.created_on)}
                </p>
                {req.admin_notes && (
                  <p className="text-xs mt-1 px-2 py-1 rounded" 
                    style={{ background: 'rgba(180,83,9,0.1)', color: '#78350f' }}>
                    Note: {req.admin_notes}
                  </p>
                )}
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                style={{ background: '#fef3e2', color: '#b45309', border: '1px solid rgba(180,83,9,0.2)' }}>
                <Clock size={10} /> Pending
              </span>
            </div>
          </div>
        ))}
        <div className="rounded-xl p-3 text-xs" 
          style={{ background: '#fef3e2', color: '#92400e', border: '1px solid rgba(180,83,9,0.1)' }}>
          <p>⏳ These requests are waiting for admin approval. You'll receive a notification once approved.</p>
        </div>
      </div>
    </div>
  );
}
function CurrentSubCard({ data, onRefresh }: { data: CurrentSub; onRefresh: () => void }) {
  const sub = data.current_subscription;
  const latest = data.latest_subscription;

  /**
   * The paid plan that is queued after the current one, if any.
   *
   * Upgrading or renewing early queues the new term to start where the old one
   * ends (no paid time is lost), so `current_subscription` can itself be a plan
   * that hasn't started. Saying so outright stops the dates reading as if the
   * upgrade took effect today.
   */
  const queued = latest && latest.id !== sub?.id && startsLater(latest.start_date)
    ? latest
    : sub && startsLater(sub.start_date)
      ? sub
      : null;

  const STATUS: Record<string, { bg: string; color: string; icon: React.ReactNode; label: string }> = {
    trialing:  { bg: '#eff6ff', color: '#1d4ed8', icon: <Clock size={13} />,        label: 'Trialing'  },
    active:    { bg: '#f0faf4', color: '#16a34a', icon: <CheckCircle2 size={13} />, label: 'Active'    },
    expired:   { bg: '#f3f4f6', color: '#6b7280', icon: <XCircle size={13} />,      label: 'Expired'   },
    cancelled: { bg: '#fef2f2', color: '#dc2626', icon: <XCircle size={13} />,      label: 'Cancelled' },
    pending:   { bg: '#fef3e2', color: '#b45309', icon: <Clock size={13} />,        label: 'Pending'   },
  };

  const cfg = queued
    ? { bg: '#eff6ff', color: '#1d4ed8', icon: <Clock size={13} />, label: 'Queued' }
    : STATUS[sub?.status ?? 'expired'] ?? STATUS.expired;

  if (!sub) return null;

  return (
    <div className="rounded-2xl p-5 mb-6 bg-white" style={{ border: '1px solid secondary', boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-lg text-secondary">
          Current Subscription
        </h2>
        <button onClick={onRefresh} className="p-1.5 rounded-lg hover:bg-gray-100">
          <RefreshCw size={14} className="text-secondary" />
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div>
          <p className="text-xs text-secondary mb-1">Plan</p>
          <p className="font-semibold text-sm text-gray-800">{sub.plan.name}</p>
        </div>
        <div>
          <p className="text-xs text-secondary mb-1">Status</p>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
            style={{ background: cfg.bg, color: cfg.color }}>
            {cfg.icon} {cfg.label}
          </span>
        </div>
        <div>
          <p className="text-xs text-secondary mb-1">{startsLater(sub.start_date) ? 'Starts' : 'Start Date'}</p>
          <p className="font-semibold text-sm text-gray-800">{fmtDate(sub.start_date)}</p>
        </div>
        <div>
          <p className="text-xs text-secondary mb-1">Expires</p>
          <p className="font-semibold text-sm text-gray-800">{fmtDate(sub.end_date)}</p>
        </div>
      </div>

      {queued && (
        <div className="mt-4 rounded-xl p-3 text-xs"
          style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid rgba(29,78,216,0.15)' }}>
          🕓 <span className="font-semibold">{queued.plan.name}</span> starts{' '}
          {fmtDate(queued.start_date)} — queued behind the plan running now, so none of the
          time you have already paid for is lost.
        </div>
      )}
    </div>
  );
}

function LimitsUsageCard({ data }: { data: CurrentSub }) {
  const usage = data.limits_usage;
  const orderHit = data.order_limit_reached === true;
  const entries = usage ? Object.entries(usage).filter(([, e]) => e.limit != null) : [];
  if (!orderHit && entries.length === 0) return null;

  const orderEntry = usage?.max_orders_per_month;
  const used = data.limit_used ?? orderEntry?.used ?? 0;
  const limit = data.limit_value ?? orderEntry?.limit ?? 0;
  const planName = data.limit_plan_name ?? data.current_subscription?.plan.name ?? 'your plan';
  const resetDate = data.order_limit_reset_date;

  return (
    <div className="rounded-2xl p-5 mb-6 bg-white" style={{ border: '1px solid secondary', boxShadow: '0 2px 12px rgba(0,0,0,0.05)' }}>
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-lg text-secondary">Plan Limits Usage</h2>
        {orderHit && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
            style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.25)' }}>
            <AlertCircle size={10} /> Limit reached
          </span>
        )}
      </div>

      {orderHit && (
        <div className="rounded-xl p-4 mb-4 flex items-start gap-3"
          style={{ background: '#fef2f2', border: '2px solid rgba(220,38,38,0.3)' }}>
          <AlertCircle size={18} style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />
          <div className="flex-1">
            <p className="font-bold text-sm" style={{ color: '#991b1b' }}>
              🚫 Monthly order limit reached
            </p>
            <p className="text-xs mt-0.5" style={{ color: '#dc2626' }}>
              You&apos;ve used <strong>{used}/{limit}</strong> orders this month on{' '}
              <strong>{planName}</strong>. New customer orders are paused{resetDate ? (
                <> until <strong>{fmtDate(resetDate)}</strong></>
              ) : null} — online delivery has been turned off. Upgrade to continue immediately.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {entries.map(([key, e]) => {
          const pct = e.limit ? Math.min(100, Math.round((e.used / e.limit) * 100)) : 0;
          return (
            <div key={key}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium text-gray-700">{e.label}</span>
                <span className={e.reached ? 'font-bold text-red-600' : 'text-gray-500'}>
                  {e.used}/{e.limit}{e.reached && ' — reached'}
                </span>
              </div>
              <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: 'rgba(81,48,18,0.1)' }}>
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: e.reached ? '#dc2626' : '#513012' }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PromoInput({ planId, onApply, onClear }: {
  planId: number;
  onApply: (r: PromoResult & { code: string }) => void;
  onClear: () => void;
}) {
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'valid' | 'invalid'>('idle');
  const [message, setMessage] = useState('');

  const handleApply = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setStatus('loading');
    try {
      const result = await post<PromoResult>('/api/v1/subscription/promos/validate/', { code: trimmed, plan: planId });
      if (result.valid) {
        setStatus('valid');
        setMessage(`Rs. ${parseFloat(result.discount_amount).toLocaleString()} discount applied!`);
        onApply({ ...result, code: trimmed });
      } else {
        setStatus('invalid');
        setMessage('Invalid or expired promo code.');
      }
    } catch (e: any) {
      setStatus('invalid');
      setMessage(e.message || 'Failed to validate.');
    }
  };

  return (
    <div className="mb-5">
      <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>Promo Code (optional)</label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Tag size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary" />
          <input type="text" value={code}
            onChange={(e) => { setCode(e.target.value.toUpperCase()); setStatus('idle'); setMessage(''); }}
            onKeyDown={(e) => e.key === 'Enter' && handleApply()}
            placeholder="Enter promo code"
            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm border outline-none"
            style={{ borderColor: status === 'valid' ? '#16a34a' : status === 'invalid' ? '#dc2626' : 'secondary', background: '#fdf6ec' }} />
        </div>
        {status === 'valid'
          ? <button onClick={() => { setCode(''); setStatus('idle'); setMessage(''); onClear(); }}
              className="px-4 py-2.5 rounded-xl text-sm font-bold border border-gray-200 text-secondary">Clear</button>
          : <button onClick={handleApply} disabled={status === 'loading' || !code.trim()}
              className="px-4 py-2.5 rounded-xl text-sm font-bold"
              style={{ background: '#513012', color: '#fff', opacity: !code.trim() ? 0.6 : 1 }}>
              {status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : 'Apply'}
            </button>
        }
      </div>
      {message && (
        <p className="text-xs mt-1.5 font-semibold" style={{ color: status === 'valid' ? '#16a34a' : '#dc2626' }}>
          {status === 'valid' ? '🎉 ' : '❌ '}{message}
        </p>
      )}
    </div>
  );
}


function PaymentModal({ plan, onClose, onSuccess }: {
  plan: Plan;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const price = parseFloat(plan.price);
  const isFree = price === 0 || plan.is_trial;

  const [step, setStep]                 = useState<'form' | 'instructions' | 'upload'>('form');
  const [paymentId, setPaymentId]       = useState<number | null>(null);
  const [instructions, setInstructions] = useState<any>(null);
  const [promo, setPromo]               = useState<(PromoResult & { code: string }) | null>(null);
  const [txRef, setTxRef]               = useState('');
  const [note, setNote]                 = useState('');
  const [proofFile, setProofFile]       = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [submitting, setSubmitting]     = useState(false);
  const [error, setError]               = useState('');
  const [bankQrUrl, setBankQrUrl]       = useState<string | null>(null);
  const [bankDetails, setBankDetails]   = useState<Record<string, string>>({});

  // Fetch bank QR on mount
  useEffect(() => {
    if (isFree) return;
    get<{ site_settings?: { bank_qr_image_url?: string; bank_details?: Record<string, string> } }>(
      '/api/v1/website-content/'
    ).then(data => {
      const ss = data?.site_settings;
      if (ss?.bank_qr_image_url) setBankQrUrl(ss.bank_qr_image_url);
      if (ss?.bank_details) setBankDetails(ss.bank_details);
    }).catch(() => {});
  }, [isFree]);

  const displayPrice = promo ? parseFloat(promo.final_amount) : price;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setProofFile(f);
    setProofPreview(URL.createObjectURL(f));
  };

 const handleCreateRequest = async () => {
  // Add validation for transaction reference
  if (!isFree && !txRef.trim()) {
    setError('Transaction reference is required. Please enter your eSewa TXN ID or bank reference.');
    return;
  }

  setSubmitting(true);
  setError('');
  try {
    const body: Record<string, any> = { plan: plan.id };
    if (promo?.code)  body.promo_code = promo.code;
    if (txRef.trim()) body.transaction_reference = txRef.trim();
    if (note.trim())  body.payment_note = note.trim();

    const data = await post<{ id: number; payment_instructions: any; final_amount: string; amount: string }>(
      '/api/v1/subscription/payments/', body,
    );
    setPaymentId(data.id);
    setInstructions(data.payment_instructions);
    if (isFree) { onSuccess(); } else { setStep('instructions'); }
  } catch (e: any) {
    setError(e.message || 'Failed to create payment request.');
  } finally {
    setSubmitting(false);
  }
};
 const handleUploadProof = async () => {
  if (!proofFile || !paymentId) {
    setError('Please upload a payment screenshot.');
    return;
  }
  
  // Add validation for transaction reference
  if (!txRef.trim()) {
    setError('Transaction reference is required.');
    return;
  }

  setSubmitting(true);
  setError('');
  try {
    const fd = new FormData();
    fd.append('proof_image', proofFile);
    fd.append('transaction_reference', txRef.trim());
    if (note.trim()) fd.append('payment_note', note.trim());
    await postForm(`/api/v1/subscription/payments/${paymentId}/upload_proof/`, fd);
    onSuccess();
  } catch (e: any) {
    setError(e.message || 'Failed to upload proof.');
  } finally {
    setSubmitting(false);
  }
};

  return (
    <>
      <div className="fixed inset-0 z-50" style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }} onClick={onClose} />
      <div className="fixed z-50 rounded-3xl overflow-y-auto w-full max-w-md bg-[#fffdf8]"
        style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)', maxHeight: '90vh',
          border: '1px solid rgba(184,147,106,0.3)', boxShadow: '0 24px 64px rgba(0,0,0,0.15)' }}>
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-bold text-xl text-secondary">
                {step === 'instructions' ? 'Payment Instructions' : step === 'upload' ? 'Upload Proof' : 'Activate Plan'}
              </h2>
              <p className="text-xs text-secondary mt-0.5">{plan.name} · {durationLabel(plan.duration_days)}</p>
            </div>
            <button onClick={onClose}><X size={20} className="text-secondary" /></button>
          </div>

          {/* Plan pill */}
          <div className="rounded-2xl p-4 mb-5" style={{ background: '#f8f4f0', border: '1px solid rgba(184,147,106,0.25)' }}>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-sm" style={{ color: '#513012' }}>{plan.name}</p>
                {promo?.code && <p className="text-xs font-semibold mt-0.5" style={{ color: '#16a34a' }}>🎉 {promo.code}</p>}
              </div>
              <div className="text-right">
                <p className="font-bold text-xl" style={{ color: '#513012' }}>
                  {isFree ? 'Free' : `Rs. ${displayPrice.toLocaleString()}`}
                </p>
                {promo && parseFloat(promo.discount_amount) > 0 && (
                  <p className="text-xs text-secondary line-through">Rs. {price.toLocaleString()}</p>
                )}
              </div>
            </div>
          </div>

          {/* form step */}
          {step === 'form' && (
            <>
              {!isFree && (
                <>
                  <div className="rounded-xl p-4 mb-4 text-xs space-y-1"
                    style={{ background: '#f0faf4', border: '1px solid rgba(34,197,94,0.2)', color: '#16a34a' }}>
                    <p className="font-bold">📞 How it works:</p>
                    <p>1. Scan the QR code below to pay</p>
                    <p>2. Enter your transaction reference</p>
                    <p>3. Upload your payment screenshot</p>
                    <p>4. Our team verifies → plan activates</p>
                  </div>

                  {bankQrUrl && (
                    <div className="rounded-2xl p-4 mb-5 text-center" style={{ background: '#fff', border: '2px dashed rgba(184,147,106,0.3)' }}>
                      <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#9a7458' }}>Scan to Pay</p>
                      <Image src={bankQrUrl} alt="Bank QR Code" width={180} height={180}
                        className="mx-auto rounded-xl border border-gray-100" style={{ maxHeight: 180 }} />
                      {bankDetails.bank_name && (
                        <div className="mt-3 text-xs space-y-0.5" style={{ color: '#513012' }}>
                          {bankDetails.bank_name && <p className="font-semibold">{bankDetails.bank_name}</p>}
                          {bankDetails.account_name && <p>{bankDetails.account_name}</p>}
                          {bankDetails.account_number && <p className="font-mono">{bankDetails.account_number}</p>}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
              <PromoInput planId={plan.id} onApply={setPromo} onClear={() => setPromo(null)} />
{!isFree && (
  <div className="mb-4">
    <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
      Transaction Reference <span style={{ color: '#dc2626' }}>*</span>
    </label>
    <input 
      type="text" 
      value={txRef} 
      onChange={(e) => setTxRef(e.target.value)}
      placeholder="eSewa TXN ID / Bank ref"
      className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
      style={{ 
        background: '#fdf6ec', 
        border: `1px solid ${!txRef.trim() && error ? '#dc2626' : 'rgba(184,147,106,0.35)'}`,
        color: '#E63946' 
      }}
      required
    />
    {!txRef.trim() && error && (
      <p className="text-xs text-red-600 mt-1">Transaction reference is required</p>
    )}
  </div>
)}
           
              {error && <p className="mb-3 text-sm text-center text-red-600">{error}</p>}
              <button 
  onClick={handleCreateRequest} 
  disabled={submitting || (!isFree && !txRef.trim())}
  className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2"
  style={{ 
    background: submitting || (!isFree && !txRef.trim()) ? '#b8936a' : '#513012', 
    color: '#fdf6ec',
    opacity: (!isFree && !txRef.trim()) ? 0.6 : 1,
    cursor: (!isFree && !txRef.trim()) ? 'not-allowed' : 'pointer'
  }}
>
  {submitting && <Loader2 size={16} className="animate-spin" />}
  {submitting ? 'Creating…' : isFree ? '✅ Activate Free Trial' : 'Get Payment Details →'}
</button>
            </>
          )}

          {/* instructions step */}
          {step === 'instructions' && (
            <>
              <div className="rounded-xl p-4 mb-5 text-sm space-y-2"
                style={{ background: '#f0fdf4', border: '1px solid rgba(34,197,94,0.25)', color: '#166534' }}>
                <p className="font-bold">💳 Payment Details</p>
                {typeof instructions === 'string'
                  ? <p>{instructions}</p>
                  : <>
                      {instructions?.message && <p>{instructions.message}</p>}
                      <div className="text-xs space-y-1 mt-1">
                        {instructions?.plan   && <p>Plan: <strong>{instructions.plan}</strong></p>}
                        {instructions?.amount && <p>Amount: <strong>Rs. {parseFloat(instructions.amount).toLocaleString()} NPR</strong></p>}
                        {instructions?.restaurant_name && <p>Restaurant: <strong>{instructions.restaurant_name}</strong></p>}
                      </div>
                    </>
                }
              </div>
              <div className="rounded-xl p-3 mb-5 text-xs"
                style={{ background: '#fef3e2', border: '1px solid rgba(180,83,9,0.2)', color: '#b45309' }}>
                Payment request created. Pay the amount, then upload screenshot.
              </div>
              {error && <p className="mb-3 text-sm text-center text-red-600">{error}</p>}
              <button onClick={() => setStep('upload')}
                className="w-full py-4 rounded-2xl font-bold text-base"
                style={{ background: '#513012', color: '#fdf6ec' }}>
                I&apos;ve Paid — Upload Screenshot →
              </button>
            </>
          )}

          {/* upload step */}
          {step === 'upload' && (
            <>
              <div className="mb-4">
                <label className="text-xs font-semibold mb-1 flex items-center gap-1" style={{ color: '#9a7458' }}>
                  Payment Screenshot <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <label className="flex flex-col items-center justify-center w-full rounded-xl cursor-pointer"
                  style={{ border: `2px dashed ${proofFile ? '#16a34a' : 'rgba(184,147,106,0.4)'}`,
                    background: proofFile ? '#f0faf4' : '#fdf6ec', minHeight: 96 }}>
                  <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
                  {proofPreview
                    ? <Image src={proofPreview} alt="proof"
                    
                     width={200}
            height={200}
                    className="rounded-lg object-cover" style={{ maxHeight: 140, maxWidth: '100%' }} />
                    : <div className="flex flex-col items-center py-4 gap-2">
                        <Upload size={20} style={{ color: '#b8936a' }} />
                        <p className="text-xs text-secondary">Click to upload screenshot</p>
                        <p className="text-xs text-gray-300">JPG, PNG, WEBP — max 5MB</p>
                      </div>
                  }
                </label>
                {proofFile && <p className="text-xs mt-1" style={{ color: '#16a34a' }}>✓ {proofFile.name}</p>}
              </div>
            <div className="mb-4">
      <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>
        Transaction Reference <span style={{ color: '#dc2626' }}>*</span>
      </label>
      <input 
        type="text" 
        value={txRef} 
        onChange={(e) => setTxRef(e.target.value)}
        placeholder="Bank ref / eSewa TXN ID"
        className="w-full px-4 py-2.5 rounded-xl text-sm outline-none"
        style={{ 
          background: '#fdf6ec', 
          border: `1px solid ${!txRef.trim() && error ? '#dc2626' : 'rgba(184,147,106,0.35)'}`,
          color: '#E63946' 
        }}
        required
      />
      {!txRef.trim() && error && (
        <p className="text-xs text-red-600 mt-1">Transaction reference is required</p>
      )}
    </div>
              <div className="mb-5">
                <label className="text-xs font-semibold mb-1 block" style={{ color: '#9a7458' }}>Note (optional)</label>
                <textarea value={note} onChange={(e) => setNote(e.target.value)}
                  placeholder="Any info for our team…" rows={2}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none resize-none"
                  style={{ background: '#fdf6ec', border: '1px solid rgba(184,147,106,0.35)', color: '#E63946' }} />
              </div>
              {error && <p className="mb-3 text-sm text-center text-red-600">{error}</p>}
              <button onClick={handleUploadProof} disabled={submitting || !proofFile}
                className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2"
                style={{ background: submitting || !proofFile ? '#b8936a' : '#513012', color: '#fdf6ec',
                  opacity: !proofFile ? 0.75 : 1, cursor: !proofFile ? 'not-allowed' : 'pointer' }}>
                {submitting && <Loader2 size={16} className="animate-spin" />}
                {submitting ? 'Uploading…' : 'Submit Payment Proof ✓'}
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}

export default function SubscriptionPage() {
  // Opening the billing page clears its unread bells. The hook was imported
  // here but never called, so plan/payment/grace notifications kept the badge
  // lit after the owner had already seen them on this page.
  useMarkNotificationsRead([
    'subscription_expired',
    'subscription_activated',
    'subscription_restricted',
    'grace_period_ending',
    'staff_grace_ended',
    'payment_approved',
    'payment_rejected',
    'limit_reached',
  ]);

  const [currentSub,    setCurrentSub]    = useState<CurrentSub | null>(null);
  const [plans,         setPlans]         = useState<Plan[]>([]);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [selectedPlan,  setSelectedPlan]  = useState<Plan | null>(null);
 

const [showSuccess, setShowSuccess] = useState(false);
const [successPlan, setSuccessPlan] = useState<Plan | null>(null);
const [showPendingApproval, setShowPendingApproval] = useState(false);
const [pendingPlan, setPendingPlan] = useState<Plan | null>(null);


  const [expandedPlans, setExpandedPlans] = useState<Set<number>>(new Set());
  const [resubmitPayment, setResubmitPayment] = useState<PaymentStatus | null>(null);
  const [enterpriseInquiry, setEnterpriseInquiry] = useState<Plan | null>(null);
  const [enterpriseSubmittedPlan, setEnterpriseSubmittedPlan] = useState<Plan | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState<number | null>(null);

  const handleCancelPayment = async (paymentId: number) => {
    setCancelConfirmId(paymentId);
  };

  const confirmCancelPayment = async () => {
    if (cancelConfirmId === null) return;
    const paymentId = cancelConfirmId;
    setCancelConfirmId(null);
    setCancelling(true);
    setCancelSuccess(false);
    setCancelError('');
    try {
      await post(`/api/v1/subscription/payments/${paymentId}/cancel/`, {});
      setCancelSuccess(true);
      await loadData();
      setTimeout(() => setCancelSuccess(false), 4000);
    } catch (e: any) {
      setCancelError(e.message || 'Failed to cancel payment request.');
      setTimeout(() => setCancelError(''), 5000);
    } finally {
      setCancelling(false);
    }
  };

  const toggleExpand = (planId: number) => {
    setExpandedPlans(prev => {
      const next = new Set(prev);
      if (next.has(planId)) next.delete(planId);
      else next.add(planId);
      return next;
    });
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [subData, plansData] = await Promise.all([
        get<CurrentSub>('/api/v1/subscription/subscriptions/current/'),
        get<{ results: Plan[] }>('/api/v1/subscription/plans/?is_active=true&ordering=ordering'),
      ]);
      setCurrentSub(subData);
      setPlans(plansData.results ?? []);

      try {
        const statusData = await get<{ results: PaymentStatus[] } | PaymentStatus[]>(
          '/api/v1/subscription/payments/',
        );
        const list = Array.isArray(statusData) ? statusData : (statusData as any).results ?? [];
        setPaymentStatus(list);
      } catch {}
    } catch (e) {
      console.error('Failed to load subscription data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const hasPendingPayment  = paymentStatus.some(p => p.status === 'pending');
  // const hasRejectedPayment = paymentStatus.some(p => p.status === 'rejected');
  const latestPayment      = paymentStatus[0] ?? null;

  // Show plans if: no payment, or last payment was rejected (can retry), or active sub (can renew)
  const canChoosePlan = !hasPendingPayment;

  const isRenewal = !!(currentSub?.current_subscription || currentSub?.latest_subscription);

 if (showPendingApproval && pendingPlan) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 max-w-lg mx-auto">
      <div className="text-6xl mb-5">⏳</div>
      <h2 className="text-2xl font-bold mb-2" style={{ color: '#b45309' }}>
        Awaiting Admin Approval
      </h2>
      <p className="text-secondary text-sm mb-6 max-w-sm">
        Your {pendingPlan.name} request has been submitted successfully.
        Our team will review and activate your plan shortly.
      </p>
      <div className="rounded-xl p-4 mb-6 text-sm text-left w-full"
        style={{ background: '#fef3e2', border: '1px solid rgba(180,83,9,0.2)', color: '#92400e' }}>
        <p className="font-bold mb-1">📋 What happens next?</p>
        <p>1. Our team reviews your request</p>
        <p>2. If valid, your plan activates within a few hours</p>
        <p>3. You'll see the status update here</p>
      </div>
      <button onClick={() => { 
        setShowPendingApproval(false); 
        setPendingPlan(null); 
        loadData(); 
      }}
        className="px-8 py-3 rounded-2xl font-bold text-sm"
        style={{ background: '#513012', color: '#fff' }}>
        View Subscription Status
      </button>
    </div>
  );
}

if (showSuccess && successPlan) {
  const isFree = parseFloat(successPlan.price) === 0 || successPlan.is_trial;
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 max-w-lg mx-auto">
      <div className="text-6xl mb-5">🎉</div>
      <h2 className="text-2xl font-bold mb-2 text-primary">
        Payment Submitted!
      </h2>
      <p className="text-secondary text-sm mb-6 max-w-sm">
        Our team will verify your payment screenshot and activate your plan shortly. You will see the status update here.
      </p>
      <div className="rounded-xl p-4 mb-6 text-sm text-left w-full"
        style={{ background: '#fef3e2', border: '1px solid rgba(180,83,9,0.2)', color: '#92400e' }}>
        <p className="font-bold mb-1">What happens next?</p>
        <p>1. Our team reviews your payment screenshot</p>
        <p>2. If valid, your plan activates within a few hours</p>
        <p>3. If rejected, you&apos;ll see the reason here and can resubmit</p>
      </div>
      <button onClick={() => { setShowSuccess(false); setSuccessPlan(null); loadData(); }}
        className="px-8 py-3 rounded-2xl font-bold text-sm"
        style={{ background: '#513012', color: '#fff' }}>
        View Subscription Status
      </button>
    </div>
  );
}

if (enterpriseSubmittedPlan) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 max-w-lg mx-auto">
      <div className="text-6xl mb-5">📨</div>
      <h2 className="text-2xl font-bold mb-2" style={{ color: '#7e22ce' }}>
        Inquiry Sent!
      </h2>
      <p className="text-secondary text-sm mb-6 max-w-sm">
        Thanks for your interest in the {enterpriseSubmittedPlan.name} plan. Our team has been
        notified and will contact you within 24 hours to discuss a custom plan tailored to your needs.
      </p>
      <button onClick={() => { setEnterpriseSubmittedPlan(null); loadData(); }}
        className="px-8 py-3 rounded-2xl font-bold text-sm"
        style={{ background: '#7e22ce', color: '#fff' }}>
        Back to Plans
      </button>
    </div>
  );
}
  return (
    <div className="px-2 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-primary">
          Subscription & Billing
        </h1>
        <p className="text-secondary text-sm mt-1">Manage your plan and payments</p>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 size={32} className="animate-spin" style={{ color: '#513012' }} />
        </div>
      ) : (
        <>
          {/* Success message after cancellation */}
          {cancelSuccess && (
            <div className="rounded-2xl p-5 mb-6"
              style={{ background: '#f0faf4', border: '2px solid rgba(22,163,74,0.3)' }}>
              <div className="flex items-start gap-3">
                <CheckCircle2 size={20} style={{ color: '#16a34a', flexShrink: 0, marginTop: 2 }} />
                <div className="flex-1">
                  <p className="font-bold text-base" style={{ color: '#166534' }}>✅ Payment Request Cancelled</p>
                  <p className="text-sm text-green-700 mt-1">
                    The payment request has been cancelled successfully. You can now choose a new plan below.
                  </p>
                </div>
              </div>
            </div>
          )}
          {/* Inline error after failed cancellation */}
          {cancelError && (
            <div className="rounded-2xl p-5 mb-6"
              style={{ background: '#fef2f2', border: '2px solid rgba(220,38,38,0.3)' }}>
              <div className="flex items-start gap-3">
                <XCircle size={20} style={{ color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
                <div className="flex-1">
                  <p className="font-bold text-base" style={{ color: '#991b1b' }}>❌ Cancel Failed</p>
                  <p className="text-sm text-red-700 mt-1">{cancelError}</p>
                </div>
              </div>
            </div>
          )}
          {/* Payment status banner — shows pending/approved/rejected with message */}
          {!cancelSuccess && !cancelError && latestPayment && (
            <PaymentStatusBanner statuses={paymentStatus} currentSub={currentSub} onRefresh={loadData} onResubmit={setResubmitPayment} onCancel={handleCancelPayment} />
          )}
          
          {/* {currentSub && <CurrentSubCard data={currentSub} onRefresh={loadData} />} */}
{currentSub && <CurrentSubCard data={currentSub} onRefresh={loadData} />}
{currentSub && <LimitsUsageCard data={currentSub} />}

{/* Show pending requests */}
<PendingRequestsCard paymentStatus={paymentStatus} onRefresh={loadData} />
          {!currentSub?.current_subscription && !hasPendingPayment && (
            <div className="rounded-xl p-4 mb-6 text-sm flex items-start gap-3"
              style={{ background: '#fef2f2', border: '1px solid rgba(220,38,38,0.2)', color: '#dc2626' }}>
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">No Active Subscription</p>
                <p className="text-xs mt-0.5 opacity-80">{currentSub?.message ?? 'Choose a plan below to get started.'}</p>
              </div>
            </div>
          )}

          <div className="mb-5">
            <h2 className="font-bold text-lg text-secondary dark:text-white">
              {currentSub?.current_subscription ? 'Upgrade or Change Plan' : 'Choose a Plan'}
            </h2>
            <p className="text-sm text-secondary dark:text-white mt-0.5">
              {currentSub?.current_subscription
                ? `You're currently on ${currentSub.current_subscription.plan.name}. Select a different plan to switch.`
                : 'Select a plan to get started.'}
            </p>
          </div>

          {hasPendingPayment ? (
            <div className="rounded-2xl p-8 text-center"
              style={{ background: '#fef3e2', border: '1px solid rgba(180,83,9,0.2)' }}>
              <p className="text-4xl mb-3">⏳</p>
              <p className="font-bold text-lg" style={{ color: '#b45309' }}>Payment Under Review</p>
              <p className="text-sm text-secondary mt-2 max-w-sm mx-auto">
                You cannot choose another plan while a payment is pending verification.
              </p>
              <button onClick={loadData}
                className="mt-4 flex items-center gap-2 mx-auto px-4 py-2 rounded-xl text-sm border border-accent-200 hover:bg-accent-50"
                style={{ color: '#b45309' }}>
                <RefreshCw size={13} /> Check Status
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mb-6">
              {plans.map((plan) => {
                const accent   = planAccent(plan);
                const price    = parseFloat(plan.price);
                const isTrial  = plan.is_trial;
                const isFree   = price === 0 || isTrial;
                const highlights = planHighlights(plan as any);

                // Is this the plan the user is currently on?
                const currentPlanCode = currentSub?.current_subscription?.plan?.code;
                const isCurrentPlan = currentPlanCode === plan.code;

                // Is the trial plan (shown as "Free Trial") but already used?
                // Backend reports this explicitly via currentSub.trial_used.
                // (Comparing current-plan codes is wrong: a brand-new restaurant
                // sits on FREE_FOREVER and would wrongly appear as "used".)
                const trialUsed = isTrial && !!currentSub?.trial_used && currentPlanCode !== plan.code;

                // Premium/Enterprise: price=0 but not trial → custom pricing
                const isCustomPricing = price === 0 && !isTrial && plan.code === 'premium';
                // Free Forever: price=0, not trial, not premium → free forever plan
                const isFreeForever = price === 0 && !isTrial && plan.code !== 'premium';

                // Determine button text
                let btnText: string;
                let btnStyle: React.CSSProperties;
                if (isCurrentPlan) {
                  btnText = 'Current Plan';
                  btnStyle = { background: '#f3f4f6', color: '#9ca3af', border: '1.5px solid #e5e7eb' };
                } else if (isTrial && trialUsed) {
                  btnText = 'Trial Already Used';
                  btnStyle = { background: '#f3f4f6', color: '#9ca3af', border: '1.5px solid #e5e7eb' };
                } else if (isTrial) {
                  btnText = 'Activate Free Trial';
                  btnStyle = { background: '#f0faf4', color: '#16a34a', border: '1.5px solid #16a34a' };
                } else if (isCustomPricing) {
                  btnText = 'Contact for Pricing';
                  btnStyle = { background: '#7e22ce', color: '#fff', border: 'none' };
                } else if (isRenewal) {
                  btnText = 'Upgrade to this Plan';
                  btnStyle = { background: accent, color: '#fff', border: 'none' };
                } else {
                  btnText = `Get ${plan.name}`;
                  btnStyle = { background: accent, color: '#fff', border: 'none' };
                }

                return (
                  <div key={plan.id}
                    className="rounded-2xl flex flex-col overflow-hidden transition-all hover:-translate-y-0.5 relative"
                    style={{
                      border: isCurrentPlan ? `2px solid ${accent}` : `2px solid ${accent}33`,
                      background: '#fff',
                      boxShadow: isCurrentPlan ? `0 4px 20px ${accent}30` : `0 4px 20px ${accent}12`,
                    }}>
                    {/* Current Plan badge */}
                    {isCurrentPlan && (
                      <div className="absolute top-3 right-3 z-10">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold"
                          style={{ background: accent, color: '#fff' }}>
                          <CheckCircle2 size={10} /> Current Plan
                        </span>
                      </div>
                    )}
                    {/* Trial badge */}
                    {isTrial && !isCurrentPlan && (
                      <div className="absolute top-3 right-3 z-10">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold"
                          style={trialUsed
                            ? { background: '#f3f4f6', color: '#9ca3af', border: '1px solid #e5e7eb' }
                            : { background: '#f0faf4', color: '#16a34a', border: '1px solid rgba(22,163,74,0.3)' }}>
                          <Gift size={10} /> {trialUsed ? 'Trial Used' : 'Free Trial'}
                        </span>
                      </div>
                    )}
                    <div className="p-5">
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3"
                        style={{ background: `${accent}15`, color: accent }}>
                        {planIcon(plan)}
                      </div>
                      <p className="font-bold text-gray-800 mb-0.5">{plan.name}</p>
                      <p className="text-xs text-secondary mb-3">{plan.description}</p>
                      <div className="flex items-end gap-1.5 mb-1">
                        {isCustomPricing
                          ? <span className="text-2xl font-bold" style={{ color: '#7e22ce' }}>Custom</span>
                          : isFreeForever
                            ? <span className="text-3xl font-bold" style={{ color: '#16a34a' }}>Free</span>
                            : isFree
                              ? <span className="text-3xl font-bold" style={{ color: accent }}>Free</span>
                              : <span className="text-3xl font-bold" style={{ color: '#E63946' }}>Rs. {price.toLocaleString()}</span>
                        }
                      </div>
                      <p className="text-xs text-secondary mb-4">
                        {isCustomPricing ? 'Tailored to your needs' : isFreeForever ? 'Free forever — no expiration' : isFree ? 'No payment needed' : durationLabel(plan.duration_days)}
                      </p>
                      <button onClick={() => {
                        if (isCurrentPlan || trialUsed) return;
                        if (isCustomPricing) {
                          setEnterpriseInquiry(plan);
                        } else {
                          setSelectedPlan(plan);
                        }
                      }}
                        disabled={isCurrentPlan || trialUsed}
                        className="w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                        style={{ ...btnStyle, opacity: (isCurrentPlan || trialUsed) ? 0.7 : 1, cursor: (isCurrentPlan || trialUsed) ? 'default' : 'pointer' }}>
                        {btnText}
                        {!(isCurrentPlan || trialUsed) && <ArrowRight size={12} />}
                      </button>
                    </div>
                    {highlights.length > 0 && (
                      <>
                        <div style={{ borderTop: '1px dashed secondary', margin: '0 16px' }} />
                        <div className="p-5 pt-3 flex-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-secondary/60 mb-2">What's Included</p>
                          <ul className="space-y-1.5">
                            {(expandedPlans.has(plan.id) ? highlights : highlights.slice(0, 8)).map((f) => (
                              <li key={f} className="flex items-start gap-1.5 text-xs text-secondary">
                                <Check size={11} className="mt-0.5 shrink-0" style={{ color: accent }} /> {f}
                              </li>
                            ))}
                          </ul>
                          {highlights.length > 8 && (
                            <button
                              onClick={() => toggleExpand(plan.id)}
                              className="mt-2 text-[11px] font-semibold underline transition-colors"
                              style={{ color: accent }}
                            >
                              {expandedPlans.has(plan.id) ? 'Show less' : `+${highlights.length - 8} more… Click to expand`}
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}

         {selectedPlan && (
  <PaymentModal
    plan={selectedPlan}
    onClose={() => setSelectedPlan(null)}
    onSuccess={() => {
      const isFree = parseFloat(selectedPlan.price) === 0 || selectedPlan.is_trial;
      
      if (isFree) {
        // Free plans: Show pending approval screen
        setPendingPlan(selectedPlan);
        setShowPendingApproval(true);
      } else {
        // Paid plans: Show success screen
        setSuccessPlan(selectedPlan);
        setShowSuccess(true);
      }
      setSelectedPlan(null);
    }}
  />
)}
         {enterpriseInquiry && (
  <EnterpriseInquiryModal
    plan={enterpriseInquiry}
    onClose={() => setEnterpriseInquiry(null)}
    onSuccess={() => {
      // Remember which plan was asked about so the success screen can name it.
      setEnterpriseSubmittedPlan(enterpriseInquiry);
      setEnterpriseInquiry(null);
    }}
  />
)}
         {resubmitPayment && (
  <ResubmitModal
    paymentId={resubmitPayment.id}
    planName={resubmitPayment.plan_detail?.name ?? 'your plan'}
    onClose={() => setResubmitPayment(null)}
    onSuccess={() => {
      setResubmitPayment(null);
      loadData();
      // Show pending approval for resubmitted free plans too
      const isFree = parseFloat(resubmitPayment.final_amount) === 0 || 
                     resubmitPayment.plan_detail?.name?.toLowerCase().includes('free');
      if (isFree) {
        setShowPendingApproval(true);
        setPendingPlan(null); // We don't have plan object, but show generic message
      } else {
        setShowSuccess(true);
        setSuccessPlan(null);
      }
    }}
  />
)}
        </>
      )}
    </div>
  );
}