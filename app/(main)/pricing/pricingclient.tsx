'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check, X, ArrowRight, Zap, Crown, Gift,
  Table2, QrCode, Users, ShoppingBag,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import { plansApi, parseJsonField } from '@/lib/subscription-api';
import { getErrorMessage } from '@/lib/errors';

interface PlanLimits {
  max_tables: number | null;
  max_qr_codes: number | null;
  analytics_enabled: boolean;
  max_staff_accounts: number | null;
  max_orders_per_month: number | null;
  custom_domain_enabled: boolean;
}

interface PlanFeatures {
  orders?: boolean;
  qr_ordering?: boolean;
  priority_support?: boolean;
  custom_contract?: boolean;
  [key: string]: boolean | undefined;
}

interface Plan {
  id: number;
  code: string;
  name: string;
  description: string;
  price: string;
  duration_days: number;
  features: PlanFeatures;
  limits: PlanLimits;
  is_trial: boolean;
  is_active: boolean;
  ordering: number;
}

// ── Human-readable labels for the boolean "features" flags ──────────────────
const FEATURE_LABELS: Record<string, string> = {
  orders: 'Order management dashboard',
  qr_ordering: 'QR code ordering',
  priority_support: 'Priority customer support',
  custom_contract: 'Custom enterprise contract',
};

// Premium/Enterprise is priced per contract — show "Custom" instead of a number.
function isPremiumPlan(plan: Plan): boolean {
  return plan.code === 'premium' || plan.code === 'enterprise';
}

function planIcon(plan: Plan) {
  if (plan.is_trial) return <Gift size={22} />;
  if (isPremiumPlan(plan)) return <Crown size={22} />;
  const p = parseFloat(plan.price);
  if (p < 2000) return <Zap size={22} />;
  return <Crown size={22} />;
}

function planAccent(plan: Plan) {
  if (plan.is_trial) return '#16a34a';
  if (isPremiumPlan(plan)) return '#7e22ce';
  const p = parseFloat(plan.price);
  if (p < 2000) return '#1d4ed8';
  return '#7e22ce';
}

function durationLabel(days: number) {
  if (days <= 31) return '1 Month';
  if (days <= 93) return '3 Months';
  if (days <= 186) return '6 Months';
  if (days <= 370) return '1 Year';
  return `${days} Days`;
}

// Plan JSON can arrive with native types (new rows) or as strings from legacy
// rows ("10", "true", "null"). Normalize before displaying.
function isFlagTrue(v: unknown): boolean {
  return v === true || v === 'true' || v === 'True' || v === 'TRUE' || v === 1 || v === '1';
}

function fmtLimit(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === '') {
    return 'Unlimited';
  }
  const num = typeof n === 'number' ? n : Number(String(n).trim());
  return Number.isFinite(num) ? num.toLocaleString() : 'Unlimited';
}

// ── Skeleton ──────────────────────────────────────────────────────────────
function SkeletonPlanCard() {
  return (
    <div
      className="relative rounded-3xl flex flex-col overflow-hidden"
      style={{ border: '2px solid #e5e7eb', background: '#fff', boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}
    >
      <div className="p-4 sm:p-6 pb-3 sm:pb-4 animate-pulse">
        <div className="w-11 h-11 rounded-2xl bg-gray-200 mb-4" />
        <div className="h-6 w-3/4 bg-gray-200 rounded mb-2" />
        <div className="h-4 w-full bg-gray-100 rounded mb-4" />
        <div className="h-10 w-2/3 bg-gray-200 rounded mb-1" />
        <div className="h-3 w-1/2 bg-gray-100 rounded mb-5" />
        <div className="h-12 w-full bg-gray-200 rounded-2xl" />
      </div>
      <div className="mx-6 border-t border-dashed border-gray-200" />
      <div className="p-6 pt-4 grid grid-cols-2 gap-3 animate-pulse">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-12 bg-gray-100 rounded-xl" />
        ))}
      </div>
      <div className="mx-6 border-t border-dashed border-gray-200" />
      <div className="p-6 pt-4 flex-1 animate-pulse">
        <div className="h-3 w-1/3 bg-gray-200 rounded mb-3" />
        <ul className="space-y-2.5">
          {[...Array(3)].map((_, i) => (
            <li key={i} className="flex items-start gap-2">
              <div className="w-3.5 h-3.5 rounded-full bg-gray-200 shrink-0 mt-0.5" />
              <div className="h-3 bg-gray-100 rounded flex-1" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ── Compact limits grid — numeric stats with icons, "Unlimited" where null ──
function LimitsGrid({ limits, accent }: { limits: PlanLimits; accent: string }) {
  const stats = [
    { icon: <Table2 size={14} />, label: 'Tables', value: fmtLimit(limits.max_tables) },
    { icon: <QrCode size={14} />, label: 'QR codes', value: fmtLimit(limits.max_qr_codes) },
    { icon: <Users size={14} />, label: 'Staff accounts', value: fmtLimit(limits.max_staff_accounts) },
    { icon: <ShoppingBag size={14} />, label: 'Orders / month', value: fmtLimit(limits.max_orders_per_month) },
  ];

  return (
    <div className="grid grid-cols-2 gap-1.5 sm:gap-2.5">
      {stats.map((s) => (
        <div
          key={s.label}
          className="rounded-xl p-3"
          style={{ background: `${accent}0a`, border: `1px solid ${accent}22` }}
        >
          <div className="flex items-center gap-1.5 mb-1" style={{ color: accent }}>
            {s.icon}
            <span className="text-[8px] sm:text-[10px] font-bold uppercase tracking-wider text-secondary">{s.label}</span>
          </div>
          <p className="font-bold text-sm" style={{ color: '#513012' }}>{s.value}</p>
        </div>
      ))}
    </div>
  );
}

function PlanCard({ plan, onSelect }: { plan: Plan; onSelect: (plan: Plan) => void }) {
  const accent = planAccent(plan);
  const price = parseFloat(plan.price);
  // features/limits can be a native object or a legacy JSON string — normalize first.
  const features = parseJsonField(plan.features);
  const limits = parseJsonField(plan.limits) as PlanLimits;
  // Genuinely free plans show "Free"; the premium/enterprise plan (flagged
  // custom_contract) shows "Custom"; plans with a real price show the amount.
  const isFree = price === 0 || plan.is_trial;
  const isCustom = isPremiumPlan(plan) || isFlagTrue(features.custom_contract);

  const includedFeatures = Object.entries(features)
    .filter(([, v]) => isFlagTrue(v))
    .map(([k]) => FEATURE_LABELS[k] ?? k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));

  // Bonus checkmarks from the limits object — only shown when the plan actually includes them.
  if (isFlagTrue(limits.analytics_enabled)) includedFeatures.push('Analytics dashboard');
  if (isFlagTrue(limits.custom_domain_enabled)) includedFeatures.push('Custom domain support');

  return (
    <div
      className="relative rounded-3xl flex flex-col overflow-hidden transition-all hover:-translate-y-1"
      style={{ border: `2px solid ${accent}33`, background: '#fff', boxShadow: `0 8px 32px ${accent}18` }}
    >
      <div className="p-6 pb-4">
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center mb-4"
          style={{ background: `${accent}15`, color: accent }}
        >
          {planIcon(plan)}
        </div>
        <h3 className="font-bold text-base sm:text-xl mb-0.5 sm:mb-1" style={{ color: '#513012' }}>
          {plan.name}
        </h3>
        <p className="text-xs sm:text-sm text-secondary mb-3 sm:mb-4">
          {plan.description}
        </p>

        <div className="flex items-end gap-2 mb-1">
          {isCustom ? (
            <span className="text-2xl sm:text-3xl lg:text-4xl font-bold" style={{ color: accent }}>
              Custom
            </span>
          ) : isFree ? (
            <span className="text-2xl sm:text-3xl lg:text-4xl font-bold" style={{ color: accent }}>
              Free
            </span>
          ) : (
            <span className="text-2xl sm:text-3xl lg:text-4xl font-bold" style={{ color: '#513012' }}>
              Rs. {price.toLocaleString()}
            </span>
          )}
        </div>
        <p className="text-[10px] sm:text-xs text-secondary mb-4 sm:mb-5">
          {isCustom ? 'Custom enterprise contract' : 
           isFree ? 'No credit card required' : `for ${durationLabel(plan.duration_days)}`}
        </p>
        <button 
          onClick={() => onSelect(plan)} 
          className="w-full py-2.5 sm:py-3 rounded-2xl font-bold text-xs sm:text-sm transition-all hover:opacity-90"
          style={{
            background: isCustom ? accent : (isFree ? '#f0faf4' : accent),
            color: isCustom ? '#fff' : (isFree ? '#16a34a' : '#fff'),
            border: !isCustom && isFree ? '1.5px solid #16a34a' : 'none',
          }}
        >
          {isCustom ? 'Contact Sales' : (isFree ? 'Start Free Trial' : `Get ${plan.name}`)}
          <ArrowRight size={14} className="inline ml-2" />
        </button>
      </div>

      {/* Limits — compact icon grid */}
      <div className="mx-6 border-t border-dashed border-gray-200" />
      <div className="p-6 pt-4">
        <p className="text-xs font-bold uppercase tracking-widest mb-3 text-secondary">Plan limits</p>
        <LimitsGrid limits={limits} accent={accent} />
      </div>

      {/* Features — checklist */}
      {includedFeatures.length > 0 && (
        <>
          <div className="mx-6 border-t border-dashed border-gray-200" />
          <div className="p-6 pt-4 flex-1">
            <p className="text-xs font-bold uppercase tracking-widest mb-3 text-secondary">What&apos;s included</p>
            <ul className="space-y-2 sm:space-y-2.5">
              {includedFeatures.map((f) => (
                <li key={f} className="flex items-start gap-1.5 sm:gap-2 text-xs sm:text-sm text-gray-600">
                  <Check size={14} className="mt-0.5 shrink-0" style={{ color: accent }} />
                  {f}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

function RegisterModal({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const router = useRouter();
  const accent = planAccent(plan);
  const isFree = parseFloat(plan.price) === 0 || plan.is_trial;
  const isCustom = isPremiumPlan(plan) || isFlagTrue(parseJsonField(plan.features).custom_contract);

  return (
    <>
      <div
        className="fixed inset-0 z-50"
        style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
        onClick={onClose}
      />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="rounded-3xl w-full max-w-sm text-center"
        style={{
          background: '#fffdf8',
          border: '1px solid rgba(184,147,106,0.3)', boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
        }}
      >
        <div className="p-5 sm:p-8 relative">
          <button onClick={onClose} className="absolute top-4 right-4" style={{ color: '#9a7458' }}>
            <X size={18} />
          </button>

          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-5"
            style={{ background: `${accent}15`, color: accent }}
          >
            {planIcon(plan)}
          </div>

          <h2 className="font-bold text-lg sm:text-xl mb-1.5 sm:mb-2" style={{ color: '#513012', fontFamily: 'Georgia, serif' }}>
            {isCustom ? 'Contact Sales' : 'Register First!'}
          </h2>
          <p className="text-xs sm:text-sm text-secondary mb-1.5 sm:mb-2">
            You selected{' '}
            <span className="font-semibold" style={{ color: '#513012' }}>{plan.name}</span>
          </p>
          <p className="text-sm text-secondary mb-7">
            {isCustom 
              ? 'This is a custom enterprise plan. Please contact our sales team for a personalized quote.'
              : 'Create your restaurant account first. You can choose and activate this plan from your dashboard after registration.'
            }
          </p>
          {isCustom ? (
            <button
              onClick={() => window.location.href = '/contact'}
              className="w-full py-3.5 rounded-2xl font-bold text-sm mb-3 flex items-center justify-center gap-2"
              style={{ background: '#513012', color: '#fff' }}
            >
              Contact Sales Team
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              onClick={() => router.push('/register')}
              className="w-full py-3.5 rounded-2xl font-bold text-sm mb-3 flex items-center justify-center gap-2"
              style={{ background: '#513012', color: '#fff' }}
            >
              {isFree ? 'Register & Start Free Trial' : 'Register Your Restaurant'}
              <ArrowRight size={14} />
            </button>
          )}

          <button
            onClick={() => router.push('/login')}
            className="w-full py-3 rounded-2xl font-semibold text-sm border border-gray-200 text-gray-600 hover:bg-gray-50"
          >
            Already have an account? Login
          </button>
        </div>
      </div>
      </div>
    </>
  );
}

export default function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);

  useEffect(() => {
  plansApi
  .list('is_active=true&ordering=ordering')
  .then((res) => {
    const plansData = res.results as unknown as Plan[];
    
    // Ensure enterprise/premium plans have custom_contract set
    const updatedPlans = plansData.map(plan => {
      if (plan.code === 'premium' || plan.code === 'enterprise') {
        return {
          ...plan,
          // parse first: legacy rows carry features as a JSON string, which
          // cannot be spread as an object.
          features: {
            ...parseJsonField(plan.features),
            custom_contract: true
          }
        };
      }
      return plan;
    });
    
    setPlans(updatedPlans);
  })
  .catch((e: any) => {
    setError(getErrorMessage(e) || 'Failed to load pricing plans');
  })
  .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="min-h-screen py-10 sm:py-10 bg-[#FAF9F6]">
        <div className="text-center px-4 sm:px-6 pt-8 sm:pt-16 pb-6 sm:pb-10">
          <div className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-[10px] sm:text-xs font-bold mb-4 sm:mb-6"
            style={{ background: '#f0faf4', color: '#16a34a', border: '1px solid rgba(34,197,94,0.3)' }}
          >
            <Gift size={11} className="sm:w-[13px] sm:h-[13px] " /> Start free — no credit card required
          </div>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold mb-2 sm:mb-4" style={{ color: '#513012' }}>
            Simple, Honest Pricing
          </h1>
          <p className="text-secondary max-w-xl mx-auto text-sm sm:text-base lg:text-lg">
            Start free for 1 month. Upgrade when you&apos;re ready. Cancel anytime.
          </p>
        </div>

        <div className="px-4 sm:px-6 pb-12 sm:pb-20 max-w-7xl mx-auto">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {[...Array(4)].map((_, i) => <SkeletonPlanCard key={i} />)}
            </div>
          ) 
          : error ? (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10 max-w-md mx-auto">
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
) : (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
    {plans.map((plan) => (
      <PlanCard key={plan.id} plan={plan} onSelect={(p) => setSelectedPlan(p)} />
    ))}
  </div>
)}

          <div className="mt-8 sm:mt-12 text-center">
            <p className="text-xs sm:text-sm text-secondary">
              All plans include QR menu, online orders, and customer dashboard.{' '}
              <a href="tel:+977-9747957999" className="underline font-medium" style={{ color: '#513012' }}>
                Call us
              </a>{' '}
              with any questions.
            </p>
          </div>
        </div>

        {selectedPlan && <RegisterModal plan={selectedPlan} onClose={() => setSelectedPlan(null)} />}
      </div>
      <Footer />
    </>
  );
}