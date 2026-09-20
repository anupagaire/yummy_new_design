'use client';

import { useState, useEffect, useCallback, ReactNode } from 'react';
import {
  Search, RefreshCw, Loader2, Download,
  CheckCircle2, Clock, XCircle, Building2, X,
  ThumbsUp, ThumbsDown, AlertCircle,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton'
import Image from 'next/image';

const API = process.env.NEXT_PUBLIC_API_URL ?? '';

function token() {
  return typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : '';
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token()}` } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.detail ?? data?.message ?? 'Failed');
  return data as T;
}

interface PaymentRequest {
  id: number;
  restaurant: number;
  restaurant_name?: string;
  plan_detail?: { name: string; price: string; duration_days: number };
  status: string;
  amount: string;
  discount_amount: string;
  final_amount: string;
  plan?: number;
  transaction_reference: string;
  payment_note: string;
  admin_notes: string;
  created_on: string;
  verified_at: string | null;
  uploaded_at: string | null;
}

interface Restaurant {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  owner_name?: string;
}

function fmtDate(d: string | null) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-NP', { year: 'numeric', month: 'long', day: 'numeric' });
}

function fmtMoney(v: string) {
  const n = parseFloat(v || '0');
  return isNaN(n) ? '0' : n.toLocaleString();
}

function durationLabel(days: number) {
  if (days <= 31) return '1 Month';
  if (days <= 93) return '3 Months';
  if (days <= 186) return '6 Months';
  if (days <= 370) return '1 Year';
  return `${days} Days`;
}

// Mobile Card Component
function InvoiceMobileCard({ 
  payment, 
  restaurant, 
  onPreview, 
  onSend, 
  onVerify,
  statusCfg
}: { 
  payment: PaymentRequest; 
  restaurant: Restaurant | null; 
  onPreview: (p: PaymentRequest) => void; 
  onSend: (p: PaymentRequest) => void; 
  onVerify: (p: PaymentRequest, action: 'approve' | 'reject') => void;
  statusCfg: Record<string, { bg: string; color: string; icon: ReactNode; label: string }>;
}) {
  const s = statusCfg[payment.status as keyof typeof statusCfg] ?? statusCfg.pending;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="font-mono font-bold text-sm" style={{ color: '#513012' }}>
            INV-{String(payment.id).padStart(5, '0')}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Building2 size={12} className="text-gray-400" />
            <span className="text-xs text-gray-700 truncate">
              {restaurant?.name ?? payment.restaurant_name ?? `Restaurant #${payment.restaurant}`}
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold"
          style={{ background: s.bg, color: s.color }}>
          {s.icon} {s.label}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs mb-2">
        <div>
          <span className="text-gray-500">Plan:</span>
          <span className="ml-1 text-gray-700">{payment.plan_detail?.name ?? `Plan #${payment.plan}`}</span>
        </div>
        <div>
          <span className="text-gray-500">Amount:</span>
          <span className="ml-1 font-bold text-[#513012]">Rs. {parseFloat(payment.final_amount || '0').toLocaleString()}</span>
        </div>
        <div className="col-span-2">
          <span className="text-gray-500">Date:</span>
          <span className="ml-1 text-gray-600">{fmtDate(payment.created_on)}</span>
        </div>
        {restaurant?.email && (
          <div className="col-span-2">
            <span className="text-gray-500">Email:</span>
            <span className="ml-1 text-gray-600 text-xs truncate">{restaurant.email}</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-gray-100">
        {payment.status === 'pending' && (
          <>
            <button 
              onClick={() => onVerify(payment, 'approve')}
              className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
              style={{ background: '#f0faf4', color: '#16a34a', border: '1px solid rgba(22,163,74,0.3)' }}>
              <ThumbsUp size={11} /> Approve
            </button>
            <button 
              onClick={() => onVerify(payment, 'reject')}
              className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
              style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.2)' }}>
              <ThumbsDown size={11} /> Reject
            </button>
          </>
        )}
        <button 
          onClick={() => onPreview(payment)}
          className="flex-1 px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-200 hover:bg-gray-50 text-gray-600"
        >
          Preview
        </button>
        <button 
          onClick={() => { onPreview(payment); onSend(payment); }}
          className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
          style={{ background: '#513012', color: '#fff' }}
        >
          <Download size={11} /> Invoice
        </button>
      </div>
    </div>
  );
}

// ─── FIXED InvoicePreview Component ────────────────────────────────────────

function InvoicePreview({ payment, restaurant }: {
  payment: PaymentRequest;
  restaurant: Restaurant | null;
}) {
  const invoiceNo = `INV-${String(payment.id).padStart(5, '0')}`;
  const discount = parseFloat(payment.discount_amount || '0');
  const amount   = parseFloat(payment.amount || '0');

  return (
    <div id="invoice-print-area" className="bg-white rounded-2xl border border-gray-200 overflow-hidden"
      style={{ fontFamily: 'Georgia, serif' }}>

      {/* Header */}
      <div className="p-6 sm:p-8 pb-4 sm:pb-6" style={{ background: 'linear-gradient(135deg, #513012 0%, #7c4a1e 100%)' }}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-wide">INVOICE</h1>
<p className="text-accent-200 dark:text-white mt-0.5 text-xs sm:text-sm">
  {invoiceNo}
</p>          </div>
          <div className="text-left sm:text-right">
            <div className="flex items-center justify-end gap-2">
              <div className="relative w-8 h-8 sm:w-10 sm:h-10">
                <Image 
                  src="/logo.png"
                  alt="Yummy Nepal"
                  fill
                  className="object-contain invert brightness-0" 
                />
              </div>
              <div>
                <p className="text-white font-bold text-base sm:text-lg">Yummy Nepal</p>
           <p className="text-[#f0d4a8] text-[10px] sm:text-xs mt-0.5">Subscription Management</p>
<p className="text-[#f0d4a8] text-[10px] sm:text-xs">Kathmandu, Nepal</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 sm:p-8">
        {/* Bill To & Invoice Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-8 mb-6 sm:mb-8">
          <div>
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-gray-500 mb-2 sm:mb-3">Bill To</p>
            <p className="font-bold text-gray-800 text-sm sm:text-base">
              {restaurant?.name ?? payment.restaurant_name ?? `Restaurant #${payment.restaurant}`}
            </p>
            {restaurant?.owner_name && <p className="text-gray-600 text-xs sm:text-sm mt-0.5">{restaurant.owner_name}</p>}
            {restaurant?.email     && <p className="text-gray-500 text-xs sm:text-sm">{restaurant.email}</p>}
            {restaurant?.phone     && <p className="text-gray-500 text-xs sm:text-sm">{restaurant.phone}</p>}
            {restaurant?.address   && <p className="text-gray-500 text-xs sm:text-sm mt-1">{restaurant.address}</p>}
          </div>
          <div className="text-left sm:text-right">
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-gray-500 mb-2 sm:mb-3">Invoice Details</p>
            <div className="space-y-0.5 sm:space-y-1 text-xs sm:text-sm">
              <div className="flex justify-between sm:justify-end gap-4 sm:gap-8">
                <span className="text-gray-500">Invoice No</span>
                <span className="font-semibold text-gray-800">{invoiceNo}</span>
              </div>
              <div className="flex justify-between sm:justify-end gap-4 sm:gap-8">
                <span className="text-gray-500">Date Issued</span>
                <span className="font-semibold text-gray-800">{fmtDate(payment.created_on)}</span>
              </div>
              {payment.verified_at && (
                <div className="flex justify-between sm:justify-end gap-4 sm:gap-8">
                  <span className="text-gray-500">Date Approved</span>
                  <span className="font-semibold text-gray-800">{fmtDate(payment.verified_at)}</span>
                </div>
              )}
              <div className="flex justify-between sm:justify-end gap-4 sm:gap-8">
                <span className="text-gray-500">Status</span>
                <span className="font-bold" style={{
                  color: payment.status === 'approved' ? '#16a34a' : payment.status === 'pending' ? '#b45309' : '#dc2626'
                }}>
                  {payment.status.toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Invoice Table */}
        <div className="mb-6 sm:mb-8 overflow-x-auto">
          <table className="w-full min-w-[280px]">
            <thead>
              <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
                <th className="py-2 sm:py-3 text-left text-[10px] sm:text-xs font-bold uppercase tracking-widest text-gray-500">Description</th>
                <th className="py-2 sm:py-3 text-center text-[10px] sm:text-xs font-bold uppercase tracking-widest text-gray-500">Duration</th>
                <th className="py-2 sm:py-3 text-right text-[10px] sm:text-xs font-bold uppercase tracking-widest text-gray-500">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #f3f4f6' }}>
                <td className="py-3 sm:py-4">
                  <p className="font-semibold text-gray-800 text-xs sm:text-sm">
                    {payment.plan_detail?.name ?? 'Subscription Plan'} — Subscription
                  </p>
                  <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5">Restaurant subscription service</p>
                </td>
                <td className="py-3 sm:py-4 text-center text-xs sm:text-sm text-gray-600">
                  {payment.plan_detail ? durationLabel(payment.plan_detail.duration_days) : '—'}
                </td>
                <td className="py-3 sm:py-4 text-right font-semibold text-gray-800 text-xs sm:text-sm">
                  NPR {fmtMoney(payment.amount)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="flex justify-end mb-6 sm:mb-8">
          <div className="w-full sm:w-64 space-y-1.5 sm:space-y-2">
            <div className="flex justify-between text-xs sm:text-sm">
              <span className="text-gray-500">Subtotal</span>
              <span className="font-semibold">NPR {fmtMoney(payment.amount)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-xs sm:text-sm">
                <span style={{ color: '#16a34a' }}>Discount</span>
                <span className="font-semibold" style={{ color: '#16a34a' }}>- NPR {fmtMoney(payment.discount_amount)}</span>
              </div>
            )}
            <div className="border-t border-gray-200 pt-1.5 sm:pt-2 flex justify-between">
              <span className="font-bold text-gray-800 text-xs sm:text-sm">Total Due</span>
              <span className="font-bold text-base sm:text-lg" style={{ color: '#513012' }}>NPR {fmtMoney(payment.final_amount)}</span>
            </div>
          </div>
        </div>

        {/* Transaction Reference */}
        {payment.transaction_reference && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 rounded-xl" style={{ background: '#f8f4f0', border: '1px solid rgba(184,147,106,0.25)' }}>
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest text-gray-500 mb-0.5">Transaction Reference</p>
            <p className="font-mono text-xs sm:text-sm text-gray-700 break-all">{payment.transaction_reference}</p>
          </div>
        )}

        {/* Admin Notes */}
        {payment.admin_notes && (
          <div className="mb-4 sm:mb-6 p-3 sm:p-4 rounded-xl" style={{ background: '#f0faf4', border: '1px solid rgba(22,163,74,0.2)' }}>
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-widest mb-0.5" style={{ color: '#166534' }}>Verified Note</p>
            <p className="text-xs sm:text-sm" style={{ color: '#166534' }}>{payment.admin_notes}</p>
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-gray-100 pt-4 sm:pt-6 text-center">
          <p className="text-[10px] sm:text-xs text-gray-500">
            This is a computer-generated invoice. For queries, contact support.
          </p>
          <p className="text-[10px] sm:text-xs text-gray-300 mt-1">Payment processed manually and verified by superadmin.</p>
        </div>
      </div>
    </div>
  );
}

// ─── Verify (Approve/Reject) Modal ────────────────────────────────────────────

function VerifyModal({ payment, action, onClose, onDone }: {
  payment: PaymentRequest;
  action: 'approve' | 'reject';
  onClose: () => void;
  onDone: () => void;
}) {
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const isApprove = action === 'approve';

  const handleSubmit = async () => {
    setSaving(true);
    setError('');
    try {
      const endpoint = isApprove
        ? `/api/v1/subscription/payments/${payment.id}/admin-verify/`
        : `/api/v1/subscription/payments/${payment.id}/admin-reject/`;
      const res = await fetch(`${API}${endpoint}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ admin_notes: notes.trim() || '' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail ?? data?.message ?? 'Request failed');
      onDone();
      onClose();
    } catch (e: any) {
      setError(e.message || 'Request failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed z-50 rounded-2xl sm:rounded-3xl w-[95%] max-w-md bg-white overflow-y-auto"
        style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          maxHeight: '90vh', boxShadow: '0 24px 64px rgba(0,0,0,0.15)' }}>
        <div className="p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <h2 className="font-bold text-lg sm:text-xl text-gray-800">
              {isApprove ? '✅ Approve Payment' : '❌ Reject Payment'}
            </h2>
            <button onClick={onClose}><X size={20} className="text-gray-500" /></button>
          </div>

          <div className="rounded-xl p-3 sm:p-4 mb-4 text-xs sm:text-sm"
            style={{ background: '#f8f4f0', border: '1px solid rgba(184,147,106,0.25)' }}>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] sm:text-xs text-gray-500">Invoice</p>
<p className="font-mono font-bold text-xs sm:text-sm text-[#513012] dark:text-white">
  INV-{String(payment.id).padStart(5, '0')}
</p>              </div>
              <div>
                <p className="text-[10px] sm:text-xs text-gray-500">Restaurant</p>
                <p className="font-semibold text-xs sm:text-sm">{payment.restaurant_name ?? `#${payment.restaurant}`}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs text-gray-500">Plan</p>
                <p className="font-semibold text-xs sm:text-sm">{payment.plan_detail?.name ?? `Plan #${payment.plan}`}</p>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs text-gray-500">Amount</p>
                <p className="font-bold text-xs sm:text-sm" style={{ color: '#513012' }}>Rs. {parseFloat(payment.final_amount || '0').toLocaleString()}</p>
              </div>
            </div>
            {payment.transaction_reference && (
              <div className="mt-2 pt-2 border-t border-gray-100">
                <p className="text-[10px] sm:text-xs text-gray-500">TXN Reference</p>
                <p className="font-mono text-[10px] sm:text-xs break-all">{payment.transaction_reference}</p>
              </div>
            )}
          </div>

          <div className="mb-4 sm:mb-5">
            <label className="text-[10px] sm:text-xs font-semibold mb-1 block text-gray-600">
              Admin Notes {isApprove ? '(optional)' : <span style={{ color: '#dc2626' }}>* required</span>}
            </label>
            <textarea value={notes} onChange={(e) => { setNotes(e.target.value); setError(''); }}
              placeholder={isApprove
                ? 'e.g. Verified against bank statement. (optional)'
                : 'Reason for rejection — restaurant will see this message'}
              rows={3}
              className="w-full px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm outline-none resize-none border border-gray-200" />
          </div>

          {isApprove && (
            <div className="mb-4 p-3 rounded-xl text-xs flex items-center gap-2"
              style={{ background: '#fef3e2', color: '#b45309' }}>
              <AlertCircle size={13} />
              This will activate the subscription and mark the payment as approved.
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
    </>
  );
}

// ─── Send Invoice Modal ───────────────────────────────────────────────────────

function SendInvoiceModal({ payment, restaurant, onClose }: {
  payment: PaymentRequest;
  restaurant: Restaurant | null;
  onClose: () => void;
}) {
  const [sending,  setSending]  = useState(false);
  const [sent,     setSent]     = useState(false);

  const handleDownloadAndSend = () => {
    setSending(true);
    try {
      const invoiceEl = document.getElementById('invoice-print-area');
      if (!invoiceEl) return;

      const invoiceNo = `INV-${String(payment.id).padStart(5, '0')}`;
      const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${invoiceNo}</title>
  <style>
    body { font-family: Georgia, serif; margin: 0; padding: 20px; color: #6b7280; }
    * { box-sizing: border-box; }
    .header { background: #513012; color: white; padding: 30px; border-radius: 12px 12px 0 0; }
    .header h1 { margin: 0; font-size: 1.8rem; letter-spacing: 4px; }
    .header-sub { color: #fbbf89; font-size: 0.8rem; margin-top: 4px; }
    .header-right { text-align: right; }
    .header-row { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px; }
    .body { padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 12px 12px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 30px; }
    .label { font-size: 0.65rem; text-transform: uppercase; letter-spacing: 2px; color: #9ca3af; font-weight: bold; margin-bottom: 8px; }
    .bill-name { font-weight: bold; font-size: 1rem; }
    .bill-detail { font-size: 0.85rem; color: #6b7280; margin-top: 2px; }
    .detail-row { display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 4px; }
    .detail-row span:first-child { color: #6b7280; }
    .detail-row span:last-child { font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    thead th { border-bottom: 2px solid #e5e7eb; padding: 10px 0; text-align: left; font-size: 0.65rem; text-transform: uppercase; letter-spacing: 2px; color: #9ca3af; }
    thead th:last-child { text-align: right; }
    thead th:nth-child(2) { text-align: center; }
    tbody td { padding: 14px 0; border-bottom: 1px solid #f3f4f6; font-size: 0.85rem; vertical-align: top; }
    tbody td:last-child { text-align: right; font-weight: 600; }
    tbody td:nth-child(2) { text-align: center; color: #6b7280; }
    .totals { display: flex; justify-content: flex-end; margin-bottom: 24px; }
    .totals-inner { width: 240px; }
    .total-row { display: flex; justify-content: space-between; font-size: 0.85rem; margin-bottom: 6px; }
    .total-row span:first-child { color: #6b7280; }
    .total-final { border-top: 2px solid #e5e7eb; padding-top: 8px; display: flex; justify-content: space-between; }
    .total-final span:first-child { font-weight: bold; }
    .total-final span:last-child { font-weight: bold; font-size: 1.1rem; color: #513012; }
    .discount { color: #16a34a !important; }
    .note-box { background: #f8f4f0; border: 1px solid rgba(184,147,106,0.25); border-radius: 8px; padding: 14px; margin-bottom: 14px; }
    .note-box .label { color: #9a7458; }
    .footer { border-top: 1px solid #f3f4f6; padding-top: 20px; text-align: center; color: #9ca3af; font-size: 0.7rem; }
    .status-approved { color: #16a34a; font-weight: bold; }
    .status-pending  { color: #b45309; font-weight: bold; }
    .status-rejected { color: #dc2626; font-weight: bold; }
    @media (max-width: 640px) {
      body { padding: 10px; }
      .header { padding: 20px; }
      .body { padding: 20px; }
      .grid-2 { grid-template-columns: 1fr; gap: 16px; }
      .header-row { flex-direction: column; align-items: flex-start; }
      .header-right { text-align: left; width: 100%; }
      .totals-inner { width: 100%; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-row">
      <div>
        <h1>INVOICE</h1>
        <p class="header-sub">${invoiceNo}</p>
      </div>
      <div class="header-right">
        <p style="font-weight:bold;font-size:1.1rem;color:white">Yummy Nepal</p>
        <p style="color:#fbbf89;font-size:0.8rem">Subscription Management</p>
        <p style="color:#fbbf89;font-size:0.8rem">Kathmandu, Nepal</p>
      </div>
    </div>
  </div>
  <div class="body">
    <div class="grid-2">
      <div>
        <p class="label">Bill To</p>
        <p class="bill-name">${restaurant?.name ?? payment.restaurant_name ?? `Restaurant #${payment.restaurant}`}</p>
        ${restaurant?.owner_name ? `<p class="bill-detail">${restaurant.owner_name}</p>` : ''}
        ${restaurant?.email ? `<p class="bill-detail">${restaurant.email}</p>` : ''}
        ${restaurant?.phone ? `<p class="bill-detail">${restaurant.phone}</p>` : ''}
        ${restaurant?.address ? `<p class="bill-detail">${restaurant.address}</p>` : ''}
      </div>
      <div style="text-align:right">
        <p class="label">Invoice Details</p>
        <div class="detail-row"><span>Invoice No</span><span>${invoiceNo}</span></div>
        <div class="detail-row"><span>Date</span><span>${fmtDate(payment.created_on)}</span></div>
        ${payment.verified_at ? `<div class="detail-row"><span>Approved</span><span>${fmtDate(payment.verified_at)}</span></div>` : ''}
        <div class="detail-row"><span>Status</span><span class="status-${payment.status}">${payment.status.toUpperCase()}</span></div>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Duration</th>
          <th>Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <strong>${payment.plan_detail?.name ?? 'Subscription Plan'}</strong><br>
            <span style="color:#6b7280;font-size:0.8rem">Restaurant subscription service</span>
          </td>
          <td>${payment.plan_detail ? durationLabel(payment.plan_detail.duration_days) : '—'}</td>
          <td>NPR ${fmtMoney(payment.amount)}</td>
        </tr>
      </tbody>
    </table>
    <div class="totals">
      <div class="totals-inner">
        <div class="total-row"><span>Subtotal</span><span>NPR ${fmtMoney(payment.amount)}</span></div>
        ${parseFloat(payment.discount_amount || '0') > 0
          ? `<div class="total-row"><span class="discount">Discount</span><span class="discount">- NPR ${fmtMoney(payment.discount_amount)}</span></div>`
          : ''}
        <div class="total-final"><span>Total Due</span><span>NPR ${fmtMoney(payment.final_amount)}</span></div>
      </div>
    </div>
    ${payment.transaction_reference
      ? `<div class="note-box"><p class="label">Transaction Reference</p><p style="font-family:monospace;word-break:break-all">${payment.transaction_reference}</p></div>`
      : ''}
    ${payment.admin_notes
      ? `<div class="note-box" style="background:#f0faf4;border-color:rgba(22,163,74,0.2)"><p class="label" style="color:#166534">Verified Note</p><p style="color:#166534">${payment.admin_notes}</p></div>`
      : ''}
    <div class="footer">
      <p>This is a computer-generated invoice. For queries, contact support.</p>
      <p style="margin-top:4px">Payment processed manually and verified by superadmin.</p>
      <p>Powered by Yummy Nepal</p>
    </div>
  </div>
</body>
</html>`;

      const blob = new Blob([html], { type: 'text/html' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `${invoiceNo}.html`;
      a.click();
      URL.revokeObjectURL(url);
      setSent(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed z-50 rounded-2xl sm:rounded-3xl w-[95%] max-w-sm bg-white p-4 sm:p-6"
        style={{ top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.15)' }}>
        {sent ? (
          <div className="text-center py-4">
            <CheckCircle2 size={40} className="mx-auto mb-3" style={{ color: '#16a34a' }} />
            <p className="font-bold text-base sm:text-lg" style={{ color: '#166534' }}>Invoice Downloaded!</p>
            <p className="text-xs sm:text-sm text-gray-500 mt-2 mb-4 sm:mb-5">
              Open the downloaded HTML file and print/share it with the restaurant admin.
            </p>
            <button onClick={onClose}
              className="w-full py-2.5 sm:py-3 rounded-2xl font-bold text-xs sm:text-sm"
              style={{ background: '#513012', color: '#fff' }}>
              Done
            </button>
          </div>
        ) : (
          <>
            <h2 className="font-bold text-lg sm:text-xl mb-2 text-gray-500">Download Invoice</h2>
           <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mb-4 sm:mb-6">
  Download invoice <strong className="text-gray-700 dark:text-white">INV-{String(payment.id).padStart(5, '0')}</strong> for{' '}
  <strong className="text-gray-700 dark:text-white">{restaurant?.name ?? `Restaurant #${payment.restaurant}`}</strong>.
  Open and print it or send via email.
</p>
            <div className="flex gap-3">
              <button onClick={onClose}
                className="flex-1 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-semibold border border-gray-200 text-gray-600">
                Cancel
              </button>
              <button onClick={handleDownloadAndSend} disabled={sending}
                className="flex-1 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                style={{ background: '#513012', color: '#fff' }}>
                {sending ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                {sending ? 'Preparing…' : 'Download'}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function SuperAdminInvoicePage() {
  const [payments,    setPayments]    = useState<PaymentRequest[]>([]);
  const [restaurants, setRestaurants] = useState<Record<number, Restaurant>>({});
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [error,       setError]       = useState('');
  const [search,      setSearch]      = useState('');
  const [page,        setPage]        = useState(1);
  const [total,       setTotal]       = useState(0);
  const PAGE_SIZE = 15;

  const [previewPayment, setPreviewPayment] = useState<PaymentRequest | null>(null);
  const [sendPayment,    setSendPayment]    = useState<PaymentRequest | null>(null);
  const [verifyTarget,   setVerifyTarget]   = useState<{ payment: PaymentRequest; action: 'approve' | 'reject' } | null>(null);

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true); else setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page), page_size: String(PAGE_SIZE),
        ordering: '-created_on',
        ...(search ? { search } : {}),
      });
      const data = await get<{ count: number; results: PaymentRequest[] }>(
        `/api/v1/subscription/payments/?${params}`,
      );
      setPayments(data.results ?? []);
      setTotal(data.count ?? 0);
      setError('');

      const ids = [...new Set((data.results ?? []).map(p => p.restaurant))];
      const restMap: Record<number, Restaurant> = { ...restaurants };
      await Promise.allSettled(
        ids.filter(id => !restMap[id]).map(async id => {
          try {
            const r = await get<Restaurant>(`/api/v1/restaurant/${id}/`);
            restMap[id] = r;
          } catch {}
        })
      );
      setRestaurants({ ...restMap });
    } catch (e: any) {
      setError(e.message || 'Failed to load.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  const STATUS_CFG = {
    pending:   { bg: '#fef3e2', color: '#b45309', icon: <Clock size={10} />,        label: 'Pending'   },
    approved:  { bg: '#f0faf4', color: '#16a34a', icon: <CheckCircle2 size={10} />, label: 'Approved'  },
    rejected:  { bg: '#fef2f2', color: '#dc2626', icon: <XCircle size={10} />,      label: 'Rejected'  },
    expired:   { bg: '#f3f4f6', color: '#6b7280', icon: <XCircle size={10} />,      label: 'Expired'   },
    cancelled: { bg: '#f3f4f6', color: '#6b7280', icon: <XCircle size={10} />,      label: 'Cancelled' },
  };

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-primary">Invoices</h1>
          <p className="text-gray-500 text-xs sm:text-sm mt-0.5">Generate and send invoices to restaurant admins</p>
        </div>
        <button onClick={() => load(true)} disabled={refreshing}
          className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm border border-gray-200 hover:bg-gray-50">
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
          <span className="hidden xs:inline">Refresh</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-md w-full">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input type="text" value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search by restaurant or plan…"
          className="w-full pl-8 sm:pl-9 pr-3 sm:pr-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm border border-gray-200 outline-none bg-white" />
      </div>

      {error && (
        <div className="p-3 sm:p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs sm:text-sm">{error}</div>
      )}

      {/* Invoice preview */}
      {previewPayment && (
        <div className="space-y-3 sm:space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
         <h2 className="font-bold text-sm sm:text-lg text-[#513012] dark:text-white">
  Invoice Preview — INV-{String(previewPayment.id).padStart(5, '0')}
</h2>
            <div className="flex gap-2 w-full sm:w-auto">
              <button onClick={() => setSendPayment(previewPayment)}
                className="flex-1 sm:flex-none items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold flex"
                style={{ background: '#513012', color: '#fff' }}>
                <Download size={14} /> Download
              </button>
              <button onClick={() => setPreviewPayment(null)}
                className="flex-1 sm:flex-none px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm border border-gray-200 text-gray-500">
                Close
              </button>
            </div>
          </div>
          <InvoicePreview
            payment={previewPayment}
            restaurant={restaurants[previewPayment.restaurant] ?? null}
          />
        </div>
      )}

      {/* Payments table / cards */}
      {!previewPayment && (
        <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-3 sm:px-5 py-3 sm:py-4 border-b border-gray-100">
            <h2 className="font-semibold text-sm sm:text-base text-gray-800">
              All Payments
              <span className="text-xs sm:text-sm font-normal text-gray-500 ml-2">({total})</span>
            </h2>
          </div>

          {loading ? (
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
                    {['Invoice', 'Restaurant', 'Plan', 'Amount', 'Status', 'Date', 'Actions'].map((h, i) => (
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
                        <Skeleton className="h-4 w-20 sm:w-24 bg-gray-200" />
                      </td>
                      <td className="py-4 px-4">
                        <Skeleton className="h-4 w-24 sm:w-32 bg-gray-200" />
                      </td>
                      <td className="py-4 px-4">
                        <Skeleton className="h-4 w-20 sm:w-24 bg-gray-200" />
                      </td>
                      <td className="py-4 px-4">
                        <Skeleton className="h-4 w-16 sm:w-20 bg-gray-200" />
                      </td>
                      <td className="py-4 px-4">
                        <Skeleton className="h-6 w-16 sm:w-20 rounded-full bg-gray-200" />
                      </td>
                      <td className="py-4 px-4">
                        <Skeleton className="h-3 w-20 sm:w-24 bg-gray-200" />
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex gap-2">
                          <Skeleton className="h-8 w-16 sm:w-20 bg-gray-200" />
                          <Skeleton className="h-8 w-16 sm:w-20 bg-gray-200" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : payments.length === 0 ? (
            <div className="text-center py-12 sm:py-16 text-gray-500">
              <p className="font-medium text-sm">No payments found</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
                      {['Invoice', 'Restaurant', 'Plan', 'Amount', 'Status', 'Date', 'Actions'].map(h => (
                        <th key={h} className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-gray-500">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map(p => {
                      const s = STATUS_CFG[p.status as keyof typeof STATUS_CFG] ?? STATUS_CFG.pending;
                      const rest = restaurants[p.restaurant];
                      return (
                        <tr key={p.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                          <td className="py-4 px-4">
                            <p className="font-mono font-bold text-sm" style={{ color: '#513012' }}>
                              INV-{String(p.id).padStart(5, '0')}
                            </p>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-2">
                              <Building2 size={13} className="text-gray-500" />
                              <p className="font-semibold text-sm text-gray-800">
                                {rest?.name ?? p.restaurant_name ?? `Restaurant #${p.restaurant}`}
                              </p>
                            </div>
                            {rest?.email && <p className="text-xs text-gray-500 mt-0.5 ml-5 truncate">{rest.email}</p>}
                          </td>
                          <td className="py-4 px-4">
                            <p className="text-sm text-gray-700">{p.plan_detail?.name ?? `Plan #${p.plan}`}</p>
                          </td>
                          <td className="py-4 px-4">
                            <p className="font-bold text-sm" style={{ color: '#513012' }}>
                              Rs. {parseFloat(p.final_amount || '0').toLocaleString()}
                            </p>
                          </td>
                          <td className="py-4 px-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                              style={{ background: s.bg, color: s.color }}>
                              {s.icon} {s.label}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <p className="text-xs text-gray-500">{fmtDate(p.created_on)}</p>
                          </td>
                          <td className="py-4 px-4">
                            <div className="flex gap-2 flex-wrap">
                              {p.status === 'pending' && (
                                <>
                                  <button onClick={() => setVerifyTarget({ payment: p, action: 'approve' })}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
                                    style={{ background: '#f0faf4', color: '#16a34a', border: '1px solid rgba(22,163,74,0.3)' }}>
                                    <ThumbsUp size={11} /> Approve
                                  </button>
                                  <button onClick={() => setVerifyTarget({ payment: p, action: 'reject' })}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
                                    style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid rgba(220,38,38,0.2)' }}>
                                    <ThumbsDown size={11} /> Reject
                                  </button>
                                </>
                              )}
                              <button onClick={() => setPreviewPayment(p)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-200 hover:bg-gray-50 text-gray-600">
                                Preview
                              </button>
                              <button onClick={() => { setPreviewPayment(p); setSendPayment(p); }}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold"
                                style={{ background: '#513012', color: '#fff' }}>
                                <Download size={11} /> Invoice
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
                {payments.map(p => (
                  <InvoiceMobileCard
                    key={p.id}
                    payment={p}
                    restaurant={restaurants[p.restaurant] ?? null}
                    onPreview={setPreviewPayment}
                    onSend={setSendPayment}
                    onVerify={(payment, action) => setVerifyTarget({ payment, action })}
                    statusCfg={STATUS_CFG}
                  />
                ))}
              </div>

              {/* Pagination */}
              {total > PAGE_SIZE && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3 sm:px-5 py-3 sm:py-4 border-t border-gray-100">
                  <p className="text-[10px] sm:text-xs text-gray-500 order-2 sm:order-1">
                    Page {page} of {Math.ceil(total / PAGE_SIZE)}
                  </p>
                  <div className="flex gap-1.5 sm:gap-2 order-1 sm:order-2">
                    <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                      className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition">
                      Previous
                    </button>
                    <button onClick={() => setPage(p => p + 1)} disabled={page >= Math.ceil(total / PAGE_SIZE)}
                      className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs border border-gray-200 disabled:opacity-40 hover:bg-gray-50 transition">
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {sendPayment && (
        <SendInvoiceModal
          payment={sendPayment}
          restaurant={restaurants[sendPayment.restaurant] ?? null}
          onClose={() => setSendPayment(null)}
        />
      )}

      {verifyTarget && (
        <VerifyModal
          payment={verifyTarget.payment}
          action={verifyTarget.action}
          onClose={() => setVerifyTarget(null)}
          onDone={() => { setVerifyTarget(null); load(true); }}
        />
      )}
    </div>
  );
}