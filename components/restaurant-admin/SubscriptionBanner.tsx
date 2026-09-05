'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  RefreshCw,
  X,
  ArrowRight,
  Timer,
  ShieldAlert,
  ShieldOff,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { fmtDate as fmtDateShared } from '@/lib/utils';

interface CurrentSub {
  is_active: boolean;
  message: string | null;
  current_subscription: {
    id: number;
    status: string;
    start_date: string;
    end_date: string;
    plan: { name: string };
  } | null;
  latest_subscription: { id: number; status: string } | null;
  // Plan-limit enforcement fields (added by get_restriction_state).
  limits_usage?: Record<string, {
    limit: number | null;
    used: number;
    reached: boolean;
    label: string;
    message: string | null;
  }> | null;
  order_limit_reached?: boolean;
  restricted?: boolean;
  order_limit_reset_date?: string | null;
  limit_plan_name?: string | null;
  limit_used?: number;
  limit_value?: number;
}

interface PaymentStatus {
  id: number;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';
  final_amount: string;
  admin_notes: string;
  plan_detail?: { name: string };
  created_on: string;
  verified_at: string | null;
}

interface GracePeriodStatus {
  in_grace_period: boolean;
  days_remaining?: number;
  grace_period_end?: string;
  restriction_level?: 'none' | 'soft' | 'staff_locked' | string;
}

function daysLeft(end: string, planName?: string) {
  // Free plan ko lagi expiry calculate nagara
  if (planName?.toLowerCase().includes('free')) {
    return Infinity;
  }
  const diff = Math.ceil((new Date(end).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return diff;
}

// Days after which "active" no longer shows the urgent countdown banner.
const EXPIRING_SOON_THRESHOLD_DAYS = 7;
// Assumed total grace period length, used only to draw the mini progress bar.
const ASSUMED_GRACE_PERIOD_DAYS = 7;

export default function SubscriptionBanner() {
  const [sub,          setSub]         = useState<CurrentSub | null>(null);
  const [payments,     setPayments]    = useState<PaymentStatus[]>([]);
  const [gracePeriod,  setGracePeriod] = useState<GracePeriodStatus | null>(null);
  const [loading,      setLoading]     = useState(true);
  const [dismissed,    setDismissed]   = useState(false);
  const [refreshing,   setRefreshing]  = useState(false);

  const load = async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const [subRes, payRes, graceRes] = await Promise.all([
        apiFetch('/api/v1/subscription/subscriptions/current/').catch(() => null),
        apiFetch('/api/v1/subscription/payments/status/').catch(() => null),
        // Not every account will have a grace period record — fail quietly.
        apiFetch('/api/v1/subscription/subscriptions/grace_period/').catch(() => null),
      ]);
      const subData = subRes?.ok ? await subRes.json().catch(() => null) : null;
      const payData = payRes?.ok ? await payRes.json().catch(() => ({ results: [] })) : { results: [] };
      const graceData = graceRes?.ok ? await graceRes.json().catch(() => null) : null;
      setSub(subData);
      const list = Array.isArray(payData) ? payData : (payData as any).results ?? [];
      setPayments(list);
      setGracePeriod(graceData);
    } catch (e) {
      console.error('SubscriptionBanner load error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading || dismissed || !sub) return null;
  const activeSub    = sub?.current_subscription;
  const latestPay    = payments[0] ?? null;

  // ── Monthly order limit reached ────────────────────────────────────────
  // Highest priority: customers can't order until reset/upgrade, so this
  // must be visible even when the subscription itself is active.
  if (sub?.order_limit_reached === true) {
    const orderUsage = sub?.limits_usage?.max_orders_per_month;
    const used       = sub?.limit_used ?? orderUsage?.used ?? 0;
    const limit      = sub?.limit_value ?? orderUsage?.limit ?? 0;
    const planName   = sub?.limit_plan_name ?? activeSub?.plan.name ?? 'your plan';
    const resetDate  = sub?.order_limit_reset_date;
    return (
      <div className="rounded-2xl p-4 mb-6 flex items-start gap-3"
        style={{ background: '#fef2f2', border: '2px solid rgba(220,38,38,0.3)' }}>
        <AlertCircle size={18} style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <p className="font-bold text-sm" style={{ color: '#991b1b' }}>
              🚫 Monthly order limit reached
            </p>
            <button onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-red-100">
              <X size={14} style={{ color: '#dc2626' }} />
            </button>
          </div>
          <p className="text-xs mt-0.5" style={{ color: '#dc2626' }}>
            You&apos;ve used <strong>{used}/{limit}</strong> orders this month on{' '}
            <strong>{planName}</strong>. New customer orders are paused{resetDate ? (
              <> until <strong>{fmtDateShared(resetDate)}</strong></>
            ) : null} — upgrade to continue immediately.
          </p>
          <Link href="/restaurant-admin/subscription"
            className="inline-flex items-center gap-1 mt-2 text-xs font-bold underline"
            style={{ color: '#dc2626' }}>
            Upgrade Plan <ArrowRight size={11} />
          </Link>
        </div>
      </div>
    );
  }
  const isPending    = latestPay?.status === 'pending';
const hasPendingRequests = payments.some(p => p.status === 'pending');
  const isRejected   = latestPay?.status === 'rejected';
  const isActive     = sub?.is_active && activeSub;
  const isExpired    = !sub?.is_active && !isPending;

  const inGrace           = gracePeriod?.in_grace_period === true;
  const isSoftRestricted   = gracePeriod?.in_grace_period === false && gracePeriod?.restriction_level === 'soft';
  const isStaffLocked      = gracePeriod?.in_grace_period === false && gracePeriod?.restriction_level === 'staff_locked';

  if (isPending && latestPay) {
  // Check if there are multiple pending requests
  const pendingCount = payments.filter(p => p.status === 'pending').length;
  const isMultiple = pendingCount > 1;
  
  return (
    <div className="rounded-2xl p-4 mb-6 flex items-start gap-3"
      style={{ background: '#fef3e2', border: '2px solid rgba(180,83,9,0.25)' }}>
      <Clock size={18} style={{ color: '#b45309', flexShrink: 0, marginTop: 1 }} />
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <p className="font-bold text-sm" style={{ color: '#92400e' }}>
            ⏳ {isMultiple ? `${pendingCount} Pending Requests` : 'Payment Under Review'}
          </p>
          <div className="flex items-center gap-2">
            <button onClick={() => load(true)} className="p-1 rounded hover:bg-accent-100" title="Refresh">
              <RefreshCw size={13} style={{ color: '#b45309' }}
                className={refreshing ? 'animate-spin' : ''} />
            </button>
            <button onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-accent-100">
              <X size={14} style={{ color: '#b45309' }} />
            </button>
          </div>
        </div>
        
        {/* Show latest pending request details */}
        <p className="text-xs mt-0.5" style={{ color: '#b45309' }}>
          {isMultiple ? `You have ${pendingCount} pending requests.` : 
            `Payment #${latestPay.id} for ${latestPay.plan_detail?.name ?? 'your plan'}`}
          {!isMultiple && ` — Rs. ${parseFloat(latestPay.final_amount || '0').toLocaleString()} NPR`}
          {isMultiple && ' Our team will review them shortly.'}
        </p>
        
        {/* Show all pending requests summary */}
        {isMultiple && (
          <div className="mt-2 space-y-1.5">
            {payments.filter(p => p.status === 'pending').map((req, index) => (
              <div key={req.id} className="text-xs flex items-center gap-2" style={{ color: '#b45309' }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#b45309' }}></span>
                <span>#{req.id} — {req.plan_detail?.name || 'Plan Request'} (Submitted: {fmtDateShared(req.created_on)})</span>
              </div>
            ))}
          </div>
        )}
        
        <p className="text-xs mt-2 opacity-75" style={{ color: '#b45309' }}>
          {isMultiple ? 'All requests are waiting for admin approval.' : 
            `Submitted ${fmtDateShared(latestPay.created_on)}. Our team usually approves within a few hours.`}
        </p>
        
        <Link href="/restaurant-admin/subscription"
          className="inline-flex items-center gap-1 mt-2 text-xs font-bold underline"
          style={{ color: '#b45309' }}>
          View All Requests <ArrowRight size={11} />
        </Link>
      </div>
    </div>
  );
}
  // ── Payment rejected ──────────────────────────────────────────────────────
  if (isRejected && latestPay) {
    return (
      <div className="rounded-2xl p-4 mb-6 flex items-start gap-3"
        style={{ background: '#fef2f2', border: '1px solid rgba(220,38,38,0.25)' }}>
        <XCircle size={18} style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <p className="font-bold text-sm" style={{ color: '#991b1b' }}>
              ❌ Payment Rejected
            </p>
            <button onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-red-100">
              <X size={14} style={{ color: '#dc2626' }} />
            </button>
          </div>
          <p className="text-xs mt-0.5" style={{ color: '#991b1b' }}>
            Your payment request for <strong>{latestPay.plan_detail?.name ?? 'your plan'}</strong> was rejected.
          </p>
          {latestPay.admin_notes && (
            <div className="mt-2 p-2.5 rounded-lg text-xs font-medium"
              style={{ background: 'rgba(220,38,38,0.08)', color: '#991b1b', border: '1px solid rgba(220,38,38,0.15)' }}>
              Admin reason: &quot;{latestPay.admin_notes}&quot;
            </div>
          )}
          <Link href="/restaurant-admin/subscription"
            className="inline-flex items-center gap-1 mt-2 text-xs font-bold underline"
            style={{ color: '#dc2626' }}>
            Try Again <ArrowRight size={11} />
          </Link>
        </div>
      </div>
    );
  }

  // ── NEW: In grace period — full access continues, show a friendly countdown ──
  if (inGrace) {
    const daysRemaining = gracePeriod?.days_remaining ?? 0;
    const progressPct = Math.max(
      0,
      Math.min(100, (daysRemaining / ASSUMED_GRACE_PERIOD_DAYS) * 100),
    );
    return (
      <div className="rounded-2xl p-4 mb-6"
        style={{
          background: 'linear-gradient(135deg, #fef9ec 0%, #fef3e2 100%)',
          border: '1px solid rgba(180,83,9,0.25)',
        }}>
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ background: 'rgba(180,83,9,0.12)' }}>
            <Timer size={18} style={{ color: '#b45309' }} />
          </div>
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="font-bold text-sm" style={{ color: '#92400e' }}>
                🟢 Grace period active
              </p>
              <button onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-accent-100">
                <X size={14} style={{ color: '#b45309' }} />
              </button>
            </div>
            <p className="text-xs mt-0.5" style={{ color: '#b45309' }}>
              Your subscription has expired, but full access continues for{' '}
              <strong>{daysRemaining} more day{daysRemaining !== 1 ? 's' : ''}</strong>{' '}
              (until {fmtDateShared(gracePeriod?.grace_period_end ?? null)}). Renew now to keep everything running smoothly.
            </p>

            {/* Mini progress bar — visual sense of urgency as days run out */}
            <div className="mt-2.5 h-1.5 w-full rounded-full overflow-hidden" style={{ background: 'rgba(180,83,9,0.15)' }}>
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${progressPct}%`, background: '#b45309' }}
              />
            </div>

            <Link href="/restaurant-admin/subscription"
              className="inline-flex items-center gap-1 mt-2.5 text-xs font-bold underline"
              style={{ color: '#b45309' }}>
              Renew Now <ArrowRight size={11} />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── NEW: Grace period ended — soft restrictions apply ────────────────────
  if (isSoftRestricted) {
    return (
      <div className="rounded-2xl p-4 mb-6 flex items-start gap-3"
        style={{ background: '#fff4ed', border: '1px solid rgba(234,88,12,0.3)' }}>
        <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
          style={{ background: 'rgba(234,88,12,0.12)' }}>
          <ShieldAlert size={18} style={{ color: '#c2410c' }} />
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <p className="font-bold text-sm" style={{ color: '#9a3412' }}>
              🟡 Grace period ended
            </p>
            <button onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-orange-100">
              <X size={14} style={{ color: '#c2410c' }} />
            </button>
          </div>
          <p className="text-xs mt-0.5" style={{ color: '#c2410c' }}>
            Some features are now limited because your subscription hasn&apos;t been renewed. Upgrade to restore full access.
          </p>
          <Link href="/restaurant-admin/subscription"
            className="inline-flex items-center gap-1 mt-2 text-xs font-bold underline"
            style={{ color: '#c2410c' }}>
            Upgrade Plan <ArrowRight size={11} />
          </Link>
        </div>
      </div>
    );
  }

  // ── NEW: Staff grace period also ended — most severe, not dismissible ────
  if (isStaffLocked) {
    return (
      <div className="rounded-2xl p-4 mb-6 flex items-start justify-between gap-3"
        style={{ background: '#fef2f2', border: '1px solid rgba(220,38,38,0.3)' }}>
        <div className="flex items-start gap-3 flex-1">
          <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ background: 'rgba(220,38,38,0.12)' }}>
            <ShieldOff size={18} style={{ color: '#dc2626' }} />
          </div>
          <div>
            <p className="font-bold text-sm" style={{ color: '#991b1b' }}>
              🔴 Grace period fully ended
            </p>
            <p className="text-xs mt-0.5" style={{ color: '#dc2626' }}>
              Extra staff accounts may now be restricted. Upgrade now to restore full team access.
            </p>
          </div>
        </div>
        <Link href="/restaurant-admin/subscription"
          className="shrink-0 text-xs font-bold underline flex items-center gap-1 mt-0.5"
          style={{ color: '#dc2626' }}>
          Upgrade Now <ArrowRight size={11} />
        </Link>
      </div>
    );
  }
// ── Active subscription ───────────────────────────────────────────────────
// Even if active, show pending requests if they exist
if (hasPendingRequests && payments.length > 0) {
  // Show pending requests banner (same as above)
  const pendingCount = payments.filter(p => p.status === 'pending').length;
  return (
    <div className="rounded-2xl p-4 mb-6 flex items-start gap-3"
      style={{ background: '#fef3e2', border: '2px solid rgba(180,83,9,0.25)' }}>
      <Clock size={18} style={{ color: '#b45309', flexShrink: 0, marginTop: 1 }} />
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <p className="font-bold text-sm" style={{ color: '#92400e' }}>
            ⏳ {pendingCount} Pending Request{pendingCount > 1 ? 's' : ''}
          </p>
          <div className="flex items-center gap-2">
            <button onClick={() => load(true)} className="p-1 rounded hover:bg-accent-100" title="Refresh">
              <RefreshCw size={13} style={{ color: '#b45309' }}
                className={refreshing ? 'animate-spin' : ''} />
            </button>
            <button onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-accent-100">
              <X size={14} style={{ color: '#b45309' }} />
            </button>
          </div>
        </div>
        <p className="text-xs mt-0.5" style={{ color: '#b45309' }}>
          You have {pendingCount} pending request{pendingCount > 1 ? 's' : ''} waiting for admin approval.
        </p>
        <div className="mt-2 space-y-1.5">
          {payments.filter(p => p.status === 'pending').map((req) => (
            <div key={req.id} className="text-xs flex items-center gap-2" style={{ color: '#b45309' }}>
              <span className="w-1.5 h-1.5 rounded-full" style={{ background: '#b45309' }}></span>
              <span>#{req.id} — {req.plan_detail?.name || 'Plan Request'}</span>
              <span className="opacity-60">({fmtDateShared(req.created_on)})</span>
            </div>
          ))}
        </div>
        <Link href="/restaurant-admin/subscription"
          className="inline-flex items-center gap-1 mt-2 text-xs font-bold underline"
          style={{ color: '#b45309' }}>
          View All Requests <ArrowRight size={11} />
        </Link>
      </div>
    </div>
  );
}

if (isActive && activeSub) {
    const isFreePlan = activeSub.plan.name?.toLowerCase().includes('free');
    const days = daysLeft(activeSub.end_date, activeSub.plan.name);
    const expiringSoon = !isFreePlan && days <= EXPIRING_SOON_THRESHOLD_DAYS;

    if (expiringSoon) {
      return (
        <div className="rounded-2xl p-4 mb-6 flex items-start gap-3"
          style={{ background: '#fef3e2', border: '1px solid rgba(180,83,9,0.25)' }}>
          <Clock size={18} style={{ color: '#b45309', flexShrink: 0, marginTop: 1 }} />
          <div className="flex-1">
            <div className="flex items-center justify-between">
              <p className="font-bold text-sm" style={{ color: '#92400e' }}>
                ⚠️ Subscription expiring in {days} day{days !== 1 ? 's' : ''}
              </p>
              <button onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-accent-100">
                <X size={14} style={{ color: '#b45309' }} />
              </button>
            </div>
            <p className="text-xs mt-0.5" style={{ color: '#b45309' }}>
              <strong>{activeSub.plan.name}</strong> — expires {fmtDateShared(activeSub.end_date)}.
              Renew now to avoid interruption.
            </p>
            <Link href="/restaurant-admin/subscription"
              className="inline-flex items-center gap-1 mt-2 text-xs font-bold underline"
              style={{ color: '#b45309' }}>
              Renew Plan <ArrowRight size={11} />
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-2xl p-4 mb-6 flex items-start gap-3"
        style={{ background: '#f0faf4', border: '1px solid rgba(22,163,74,0.25)' }}>
        <CheckCircle2 size={18} style={{ color: '#16a34a', flexShrink: 0, marginTop: 1 }} />
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <p className="font-bold text-sm" style={{ color: '#166534' }}>
              ✅ Subscription Active
            </p>
            <button onClick={() => setDismissed(true)} className="p-1 rounded hover:bg-green-100">
              <X size={14} style={{ color: '#16a34a' }} />
            </button>
          </div>
          <p className="text-xs mt-0.5" style={{ color: '#166534' }}>
            <strong>{activeSub.plan.name}</strong>
            {isFreePlan 
              ? ' — Active' 
              : ` — active from ${fmtDateShared(activeSub.start_date)} to ${fmtDateShared(activeSub.end_date)}`
            }
          </p>
        </div>
      </div>
    );
  }
  // ── Fallback: expired with no grace-period data available ────────────────
  if (isExpired) {
    return (
      <div className="rounded-2xl p-4 mb-6 flex items-start justify-between gap-3"
        style={{ background: '#fef2f2', border: '1px solid rgba(220,38,38,0.25)' }}>
        <div className="flex items-start gap-3 flex-1">
          <AlertCircle size={18} style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />
          <div>
            <p className="font-bold text-sm" style={{ color: '#991b1b' }}>
              Subscription expired or inactive
            </p>
            <p className="text-xs mt-0.5" style={{ color: '#dc2626' }}>
              {sub?.message ?? 'Renew to enable QR ordering and order taking.'}
            </p>
          </div>
        </div>
        <Link href="/restaurant-admin/subscription"
          className="shrink-0 text-xs font-bold underline flex items-center gap-1 mt-0.5"
          style={{ color: '#dc2626' }}>
          Choose a Plan <ArrowRight size={11} />
        </Link>
      </div>
    );
  }

  return null;
}