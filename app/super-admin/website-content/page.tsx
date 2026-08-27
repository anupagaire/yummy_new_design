'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Layout, Info, Star, HelpCircle, CreditCard, Upload, Loader2, CheckCircle2, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import Image from 'next/image';

const API = process.env.NEXT_PUBLIC_API_URL ?? '';

const contentSections = [
  { title: 'Navbar & Hero', href: '/super-admin/website-content/navbar-hero', icon: Layout, description: 'Edit navbar links, buttons, hero slides' },
  { title: 'How It Works', href: '/super-admin/website-content/how-it-works', icon: HelpCircle, description: 'Edit steps shown on the how it works section' },
  { title: 'Testimonials', href: '/super-admin/website-content/testimonials', icon: Star, description: 'Edit testimonials section and restaurant cards' },
  { title: 'About Sections', href: '/super-admin/website-content/commitments', icon: Info, description: 'Edit commitment section and why choose us' },
  { title: 'Footer', href: '/super-admin/website-content/footer', icon: Layout, description: 'Edit footer links, contact info, socials' },
  { title: 'About Page', href: '/super-admin/website-content/aboutpage', icon: Info, description: 'Edit about us content' },
];

function PaymentSettingsCard() {
  const [bankQrFile, setBankQrFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [bankDetails, setBankDetails] = useState({
    bank_name: '', account_name: '', account_number: '',
  });
  const [currentQrUrl, setCurrentQrUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch('/api/v1/website-content/');
        if (res.ok) {
          const data = await res.json();
          const ss = data.site_settings || {};
          setCurrentQrUrl(ss.bank_qr_image_url || null);
          if (ss.bank_details && typeof ss.bank_details === 'object') {
            setBankDetails({
              bank_name: ss.bank_details.bank_name || '',
              account_name: ss.bank_details.account_name || '',
              account_number: ss.bank_details.account_number || '',
            });
          }
        }
      } catch {} finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBankQrFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      // Step 1: Save bank_details as JSON
      const jsonRes = await apiFetch('/api/v1/website-content/update-all/', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          site_settings: { bank_details: bankDetails },
        }),
      });
      if (!jsonRes.ok) {
        const data = await jsonRes.json().catch(() => ({}));
        throw new Error(data?.detail || 'Failed to save bank details.');
      }

      // Step 2: Upload QR image if selected via dedicated endpoint
      if (bankQrFile) {
        const fd = new FormData();
        fd.append('bank_qr_image', bankQrFile);
        const imgRes = await apiFetch('/api/v1/website-content/upload-bank-qr/', {
          method: 'POST',
          body: fd,
        });
        if (!imgRes.ok) {
          const data = await imgRes.json().catch(() => ({}));
          throw new Error(data?.detail || 'Failed to upload QR image.');
        }
        const imgData = await imgRes.json();
        if (imgData.bank_qr_image_url) setCurrentQrUrl(imgData.bank_qr_image_url);
      }

      setSuccess('Payment settings saved!');
      setBankQrFile(null);
      setPreview(null);
      setTimeout(() => setSuccess(''), 3000);
    } catch (e: any) {
      setError(e.message || 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <div className="bg-white border border-accent rounded-2xl p-5 sm:p-6 mt-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
          <CreditCard className="w-5 h-5 text-purple-600" />
        </div>
        <div>
          <h2 className="font-semibold text-gray-800">Payment QR Code</h2>
          <p className="text-sm text-gray-500">Bank QR shown to restaurant admins during plan upgrades</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {/* QR Upload */}
        <div>
          <label className="text-xs font-semibold text-gray-600 mb-2 block">Bank QR Code Image</label>
          <label className="flex flex-col items-center justify-center w-full rounded-xl cursor-pointer border-2 border-dashed transition-all"
            style={{ borderColor: preview || currentQrUrl ? '#16a34a' : '#d1d5db', background: preview || currentQrUrl ? '#f0fdf4' : '#f9fafb', minHeight: 160 }}>
            <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
            {(preview || currentQrUrl) ? (
              <Image src={preview || currentQrUrl || ''} alt="Bank QR" width={140} height={140}
                className="rounded-lg object-contain" style={{ maxHeight: 140 }} />
            ) : (
              <div className="flex flex-col items-center py-6 gap-2">
                <Upload size={24} className="text-gray-400" />
                <p className="text-sm text-gray-500">Click to upload QR code</p>
                <p className="text-xs text-gray-400">JPG, PNG — max 5MB</p>
              </div>
            )}
          </label>
          {preview && <p className="text-xs text-green-600 mt-1">New file selected (click Save to upload)</p>}
        </div>

        {/* Bank Details */}
        <div className="space-y-3">
          <label className="text-xs font-semibold text-gray-600 block">Bank Account Details</label>
          <input type="text" value={bankDetails.bank_name}
            onChange={e => setBankDetails(prev => ({ ...prev, bank_name: e.target.value }))}
            placeholder="Bank name (e.g. Nabil Bank)"
            className="w-full px-3 py-2.5 rounded-xl text-sm border border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/10 outline-none transition-all" />
          <input type="text" value={bankDetails.account_name}
            onChange={e => setBankDetails(prev => ({ ...prev, account_name: e.target.value }))}
            placeholder="Account name (e.g. Yummy Nepal)"
            className="w-full px-3 py-2.5 rounded-xl text-sm border border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/10 outline-none transition-all" />
          <input type="text" value={bankDetails.account_number}
            onChange={e => setBankDetails(prev => ({ ...prev, account_number: e.target.value }))}
            placeholder="Account number"
            className="w-full px-3 py-2.5 rounded-xl text-sm border border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/10 outline-none transition-all" />
        </div>
      </div>

      {error && <p className="text-xs text-red-600 mt-3">{error}</p>}
      {success && <p className="text-xs text-green-600 mt-3">{success}</p>}

      <div className="flex justify-end mt-4">
        <button onClick={handleSave} disabled={saving}
          className="px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 bg-[#513012] text-white hover:bg-[#3f250e] disabled:opacity-60 transition-all">
          {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
          {saving ? 'Saving...' : 'Save Payment Settings'}
        </button>
      </div>
    </div>
  );
}

export default function WebsiteContentPage() {
  return (
    <div className="max-w-3xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-2 text-primary">Website Content</h1>
      <p className="text-primary mb-8">Manage your public website content from here.</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {contentSections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="flex items-start gap-4 p-5 border border-primary/15 rounded-xl hover:border-primary/40 hover:bg-primary/5 transition-all group"
          >
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 group-hover:bg-primary/20 transition">
              <section.icon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-gray-800">{section.title}</h2>
              <p className="text-sm text-primary mt-0.5">{section.description}</p>
            </div>
          </Link>
        ))}
      </div>

      <PaymentSettingsCard />
    </div>
  );
}