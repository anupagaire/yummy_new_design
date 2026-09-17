'use client';

import { useState, useEffect } from 'react';
import { Upload, Trash2, Loader2, MapPin, CheckCircle2, AlertCircle, Save, Building2, Image as ImageIcon, Receipt, Camera, Clock } from 'lucide-react';
import Image from 'next/image';
import { apiFetch } from '@/lib/api';
import { Skeleton } from '@/components/ui/skeleton';
import LocationSettings from '@/components/restaurant-admin/LocationSettings';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import OnlineOrderingToggle from '@/components/restaurant-admin/OnlineOrderingToggle';
import QrLocationToggle from '@/components/restaurant-admin/QrLocationToggle';
import { Plus, X, } from 'lucide-react';
interface RestaurantData {
  id: number;
  name: string;
  address: string;
  city: string;
  zip: string;
  availability: string | null;
  status: boolean;
  photos: { id: number; photo_url: string; purpose: string }[];
  latitude?: string | number | null;
  longitude?: string | number | null;
  parent?: number | null;
  vat_percentage?: number;
  pan_vat_number?: string;
  /** Peak-hour windows as stored by the API: [{days: [0..6], start: 'HH:MM', end: 'HH:MM'}]. */
  peak_hours?: PeakHourWindow[] | string;
}

async function compressImage(file: File, targetSizeKB = 300, maxWidth = 1600): Promise<File> {
  if (file.size / 1024 <= targetSizeKB) return file;
  const imageBitmap = await createImageBitmap(file);
  let { width, height } = imageBitmap;
  if (width > maxWidth) { height = Math.round((height * maxWidth) / width); width = maxWidth; }
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(imageBitmap, 0, 0, width, height);
  let quality = 0.9;
  let blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  while (blob && blob.size / 1024 > targetSizeKB && quality > 0.1) {
    quality -= 0.1;
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  }
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), { type: 'image/jpeg', lastModified: Date.now() });
}

function resolveUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const base = process.env.NEXT_PUBLIC_API_URL ?? '';
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}
type PeakHourWindow = {
  start: string; // "HH:MM"
  end: string;   // "HH:MM"
  days: number[]; // 0=Mon, 6=Sun
};

/**
 * The saved windows, shaped for the editor.
 *
 * The API stores `peak_hours` as a list of windows (a legacy row may still hold
 * a plain string, which is ignored). The editor used to start at a hard-coded
 * window and was never filled from the server — so just opening Settings and
 * pressing Save wrote that default over the restaurant's real hours.
 */
function peakWindowsFromApi(value: RestaurantData['peak_hours']): PeakHourWindow[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((win) => {
    if (!win || typeof win.start !== 'string' || typeof win.end !== 'string') return [];
    return [{
      start: win.start,
      end: win.end,
      days: Array.isArray(win.days) ? win.days.filter((day) => typeof day === 'number') : [],
    }];
  });
}

/** '12:00–14:00, 19:00–21:00' — the one-line summary form. */
function formatPeakWindows(windows: PeakHourWindow[]): string {
  return windows.map((win) => `${win.start}–${win.end}`).join(', ');
}

const DAYS = [
  { value: 0, label: 'Mon' },
  { value: 1, label: 'Tue' },
  { value: 2, label: 'Wed' },
  { value: 3, label: 'Thu' },
  { value: 4, label: 'Fri' },
  { value: 5, label: 'Sat' },
  { value: 6, label: 'Sun' },
];

const TIME_OPTIONS = (() => {
  const opts: { value: string; label: string }[] = [];
  for (let h = 0; h < 24; h++) {
    for (let m = 0; m < 60; m += 30) { // 30 min interval
      const hh = String(h).padStart(2, '0');
      const mm = String(m).padStart(2, '0');
      const value = `${hh}:${mm}`;
      // 12-hour label for display
      const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
      const ampm = h < 12 ? 'AM' : 'PM';
      const label = `${hour12}:${mm} ${ampm}`;
      opts.push({ value, label });
    }
  }
  return opts;
})();


function SettingsSection({ icon, title, description, children }: {
  icon: React.ReactNode; title: string; description?: string; children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden h-full">
      <div className="px-5 pt-5 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#513012]/5 text-[#513012] shrink-0">
            {icon}
          </div>
          <div>
            <h3 className="text-[#513012] font-bold text-sm sm:text-base">{title}</h3>
            {description && <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{description}</p>}
          </div>
        </div>
      </div>
      <div className="px-5 py-5">{children}</div>
    </div>
  );
}

function Alert({ type, msg }: { type: 'success' | 'error'; msg: string }) {
  return (
    <div className={`flex items-start gap-2.5 p-3 rounded-xl text-xs sm:text-sm border ${
      type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'
    }`}>
      {type === 'success'
        ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
      <span className="leading-relaxed">{msg}</span>
    </div>
  );
}

export default function GlobalSettingsPage() {
  const [restaurant, setRestaurant] = useState<RestaurantData | null>(null);
  const [loadingPage, setLoadingPage] = useState(true);
  const [locationUpdated, setLocationUpdated] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  const coverPhoto = restaurant?.photos?.find((p) => p.purpose === 'cover');
  const logoPhoto  = restaurant?.photos?.find((p) => p.purpose === 'logo');

  const [restaurantForm, setRestaurantForm] = useState({ name: '', address: '', city: '', zip: '' });
  const [isSavingInfo, setIsSavingInfo]     = useState(false);
  const [infoSuccess, setInfoSuccess]       = useState('');

  const [vatPercent, setVatPercent]   = useState<string>('13');
  const [isSavingVat, setIsSavingVat] = useState(false);
  const [vatSuccess, setVatSuccess]   = useState('');

  const [panVatNumber, setPanVatNumber]     = useState('');
  const [isSavingPanVat, setIsSavingPanVat] = useState(false);
  const [panVatSuccess, setPanVatSuccess]   = useState('');

  const [isSavingPeakHours, setIsSavingPeakHours] = useState(false);
  const [peakHoursSuccess, setPeakHoursSuccess]   = useState('');

  const restaurantId = typeof window !== 'undefined' ? localStorage.getItem('restaurant_id') : null;
// Filled from the server when the restaurant loads (see the effect below).
// Empty means "no peak hours configured" — never a fabricated default.
const [peakWindows, setPeakWindows] = useState<PeakHourWindow[]>([]);
  useEffect(() => {
    if (!restaurantId) { setError('Restaurant ID not found. Please login again.'); setLoadingPage(false); return; }
    fetchRestaurant();
  }, []);

  useEffect(() => {
    if (restaurant) {
      setRestaurantForm({ name: restaurant.name ?? '', address: restaurant.address ?? '', city: restaurant.city ?? '', zip: restaurant.zip ?? '' });
      setVatPercent(String(restaurant.vat_percentage ?? 13));
      setPanVatNumber(restaurant.pan_vat_number ?? '');
      setPeakWindows(peakWindowsFromApi(restaurant.peak_hours));
    }
  }, [restaurant]);

  const fetchRestaurant = async () => {
    try {
      setLoadingPage(true);
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`);
      if (!res.ok) { setError('Failed to load restaurant data.'); return; }
      const raw = await res.json();
      setRestaurant(raw.data ?? raw);
    } catch { setError('Network error loading restaurant.'); }
    finally { setLoadingPage(false); }
  };

  const handleSaveRestaurantInfo = async () => {
    if (!restaurantId) return;
    setIsSavingInfo(true); setError(''); setInfoSuccess('');
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ name: restaurantForm.name, address: restaurantForm.address, city: restaurantForm.city, zip: restaurantForm.zip || null }),
      });
      if (!res.ok) { setError('Failed to save restaurant info.'); return; }
      const raw = await res.json(); setRestaurant(raw.data ?? raw);
      setInfoSuccess('Restaurant info saved!'); setTimeout(() => setInfoSuccess(''), 3000);
    } catch { setError('Network error while saving.'); }
    finally { setIsSavingInfo(false); }
  };

  const handleSaveVat = async () => {
    if (!restaurantId) return;
    const val = parseFloat(vatPercent);
    if (isNaN(val) || val < 0 || val > 100) { setError('VAT must be 0–100.'); return; }
    setIsSavingVat(true); setError(''); setVatSuccess('');
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, { method: 'PATCH', body: JSON.stringify({ vat_percentage: val }) });
      if (!res.ok) { setError('Failed to save VAT.'); return; }
      const raw = await res.json(); setRestaurant(raw.data ?? raw);
      setVatSuccess('VAT updated!'); setTimeout(() => setVatSuccess(''), 3000);
    } catch { setError('Network error.'); }
    finally { setIsSavingVat(false); }
  };

  const handleSavePanVat = async () => {
    if (!restaurantId) return;
    setIsSavingPanVat(true); setError(''); setPanVatSuccess('');
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, { method: 'PATCH', body: JSON.stringify({ pan_vat_number: panVatNumber }) });
      if (!res.ok) { setError('Failed to save PAN/VAT.'); return; }
      const raw = await res.json(); setRestaurant(raw.data ?? raw);
      setPanVatSuccess('PAN/VAT saved!'); setTimeout(() => setPanVatSuccess(''), 3000);
    } catch { setError('Network error.'); }
    finally { setIsSavingPanVat(false); }
  };

const handleSavePeakHours = async () => {
  if (!restaurantId) return;

  // Validation: start र end एउटै हुनु हुँदैन
  for (const win of peakWindows) {
    if (win.start === win.end) {
      setError('Start time and end time cannot be the same. Please fix it.');
      setTimeout(() => setError(''), 4000);
      return;
    }
  }

  setIsSavingPeakHours(true);
  setError('');
  setPeakHoursSuccess('');

  try {
    const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, {
      method: 'PATCH',
      body: JSON.stringify({ peak_hours: peakWindows }), // ✅ array of objects
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const msg =
        data?.errors?.peak_hours?.[0] ||
        data?.message ||
        'Failed to save opening hours.';
      setError(msg);
      return;
    }

    const raw = await res.json();
    setRestaurant(raw.data ?? raw);

    const updated = raw.data ?? raw;
    if (Array.isArray(updated?.peak_hours)) {
      // Normalize: a window saved without a `days` key is valid server-side, but
      // its raw shape would break the day buttons (`win.days.includes`).
      setPeakWindows(peakWindowsFromApi(updated.peak_hours));
    }

    setPeakHoursSuccess('Opening hours saved!');
    setTimeout(() => setPeakHoursSuccess(''), 3000);
  } catch {
    setError('Network error.');
  } finally {
    setIsSavingPeakHours(false);
  }
};

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !restaurantId) return;
    setIsUploadingPhoto(true); setError('');
    try {
      const file = await compressImage(rawFile);
      const formData = new FormData();
      formData.append('type', 'restaurant'); formData.append('object_id', restaurantId);
      formData.append('photo', file); formData.append('purpose', 'logo');
      const existingLogo = restaurant?.photos?.find((p) => p.purpose === 'logo');
      const res = existingLogo
        ? await apiFetch(`/api/v1/photo/${existingLogo.id}/`, { method: 'PATCH', body: formData })
        : await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });
      if (!res.ok) { setError(`Photo upload failed (${res.status}).`); return; }
      await fetchRestaurant();
      setSuccessMsg('Logo updated!'); setTimeout(() => setSuccessMsg(''), 3000);
    } catch { setError('Network error uploading photo.'); }
    finally { setIsUploadingPhoto(false); }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !restaurantId) return;
    setIsUploadingCover(true); setError('');
    try {
      const file = await compressImage(rawFile);
      const formData = new FormData();
      formData.append('type', 'restaurant'); formData.append('object_id', restaurantId);
      formData.append('photo', file); formData.append('purpose', 'cover');
      const existingCover = restaurant?.photos?.find((p) => p.purpose === 'cover');
      const res = existingCover
        ? await apiFetch(`/api/v1/photo/${existingCover.id}/`, { method: 'PATCH', body: formData })
        : await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });
      if (!res.ok) { setError(`Cover upload failed (${res.status}).`); return; }
      await fetchRestaurant();
      setSuccessMsg('Cover updated!'); setTimeout(() => setSuccessMsg(''), 3000);
    } catch { setError('Network error uploading cover.'); }
    finally { setIsUploadingCover(false); }
  };

  const handleDeletePhoto = async (photoId: number) => {
    setDeleteConfirmId(null); setIsDeletingPhoto(photoId);
    try {
      const res = await apiFetch(`/api/v1/photo/${photoId}/`, { method: 'DELETE' });
      if (!res.ok && res.status !== 204) { setError('Failed to delete photo.'); return; }
      setRestaurant((prev) => prev ? { ...prev, photos: prev.photos.filter((p) => p.id !== photoId) } : prev);
      setSuccessMsg('Photo deleted.'); setTimeout(() => setSuccessMsg(''), 2000);
    } catch { setError('Network error deleting photo.'); }
    finally { setIsDeletingPhoto(null); }
  };

  /* ── Loading ── */
  if (loadingPage) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl mx-auto space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48 bg-gray-200" />
          <Skeleton className="h-4 w-72 bg-gray-200" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[1,2,3,4].map((i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Skeleton className="w-9 h-9 rounded-xl bg-gray-200" />
                <Skeleton className="h-4 w-36 bg-gray-200" />
              </div>
              <Skeleton className="h-10 w-full bg-gray-200" />
              <Skeleton className="h-10 w-full bg-gray-200" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const isBranch = !!restaurant?.parent;
  const initials = (restaurant?.name?.charAt(0) || 'R').toUpperCase();

  /* ── Branch view ── */
  if (isBranch) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#513012]">Branch Settings</h1>
          <p className="text-gray-500 text-sm">Manage settings for your branch</p>
        </div>
        {error && <Alert type="error" msg={error} />}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SettingsSection icon={<Receipt size={18} />} title="VAT / Tax Settings" description="VAT rate set by the brand owner">
            <div className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100">
              <span className="text-3xl font-extrabold text-[#513012]">{restaurant?.vat_percentage ?? 13}%</span>
              <div>
                <p className="text-sm font-semibold text-gray-700">VAT Rate</p>
                <p className="text-xs text-gray-400">Contact brand owner to change</p>
              </div>
            </div>
          </SettingsSection>
          <SettingsSection icon={<Clock size={18} />} title="Opening Hours" description="Peak hours set by the brand owner">
            <div className="space-y-3">
              <Textarea value={formatPeakWindows(peakWindows)} rows={2} readOnly
                placeholder={`Mon–Fri: 10:00 AM – 10:00 PM\nSat–Sun: 9:00 AM – 11:00 PM`}
                className="text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 resize-none" />
              <p className="text-xs text-gray-500">
                Contact the brand owner to change these.
              </p>
            </div>
          </SettingsSection>
          <OnlineOrderingToggle restaurantId={restaurantId} />
          <QrLocationToggle restaurantId={restaurantId} />
        </div>
      </div>
    );
  }

  /* ── Owner view ── */
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl mx-auto space-y-5">

      {/* Page Header */}
      <div className="flex items-start gap-4">
        {logoPhoto ? (
          <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-gray-200 shrink-0">
            <Image src={resolveUrl(logoPhoto.photo_url)} alt="Logo" width={56} height={56} className="w-full h-full object-contain bg-gray-50" />
          </div>
        ) : (
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#513012] to-[#513012]/70 flex items-center justify-center text-white text-xl font-extrabold shrink-0 shadow-md">
            {initials}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#513012] truncate">{restaurant?.name || 'Restaurant Settings'}</h1>
          <p className="text-gray-500 text-sm mt-0.5">Manage your restaurant profile, branding, tax, and location</p>
        </div>
      </div>

      {error && <Alert type="error" msg={error} />}
      {successMsg && <Alert type="success" msg={successMsg} />}
      {infoSuccess && <Alert type="success" msg={infoSuccess} />}

      {/* ── ROW 1: Restaurant Info (left) + Branding (right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">

        {/* Restaurant Info */}
        <SettingsSection icon={<Building2 size={18} />} title="Restaurant Information" description="Your restaurant's public details">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Restaurant Name <span className="text-red-500">*</span></Label>
              <Input value={restaurantForm.name} onChange={(e) => setRestaurantForm({ ...restaurantForm, name: e.target.value })}
                placeholder="e.g. Namaste Restaurant"
                className="h-10 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">Address <span className="text-red-500">*</span></Label>
              <Textarea value={restaurantForm.address} rows={2} onChange={(e) => setRestaurantForm({ ...restaurantForm, address: e.target.value })}
                placeholder="Full street address"
                className="text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 resize-none" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">City <span className="text-red-500">*</span></Label>
                <Input value={restaurantForm.city} onChange={(e) => setRestaurantForm({ ...restaurantForm, city: e.target.value })}
                  placeholder="Kathmandu"
                  className="h-10 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">ZIP Code</Label>
                <Input value={restaurantForm.zip} onChange={(e) => setRestaurantForm({ ...restaurantForm, zip: e.target.value })}
                  placeholder="44600"
                  className="h-10 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20" />
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <Button onClick={handleSaveRestaurantInfo} disabled={isSavingInfo}
                className="bg-[#513012] hover:bg-[#3f250e] text-white text-sm font-semibold h-10 px-5 rounded-xl">
                {isSavingInfo ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : <><Save className="mr-2 h-4 w-4" />Save Info</>}
              </Button>
            </div>
          </div>
        </SettingsSection>

        {/* Branding */}
        <SettingsSection icon={<ImageIcon size={18} />} title="Branding" description="Click any image to upload a new one">
          <div className="grid grid-cols-2 gap-4">
            {/* Logo */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Logo</Label>
              <label htmlFor="photo-upload"
                className={`relative block w-full aspect-square rounded-xl overflow-hidden cursor-pointer transition-all ${
                  logoPhoto ? 'border border-gray-200 hover:border-[#513012]/40' : 'border-2 border-dashed border-gray-200 hover:border-[#513012]/40 bg-gray-50/50'
                } ${isUploadingPhoto ? 'pointer-events-none' : ''}`}>
                {logoPhoto ? (
                  <>
                    <Image src={resolveUrl(logoPhoto.photo_url)} alt="Logo" fill sizes="200px" className="object-contain p-2" />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 bg-black/20 transition-all">
                      <div className="bg-white/90 rounded-full px-2.5 py-1 flex items-center gap-1 shadow">
                        <Camera className="w-3 h-3 text-[#513012]" /><span className="text-xs font-semibold text-[#513012]">Change</span>
                      </div>
                    </div>
                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteConfirmId(logoPhoto.id); }}
                      disabled={isDeletingPhoto === logoPhoto.id}
                      className="absolute top-1.5 right-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center shadow z-10">
                      {isDeletingPhoto === logoPhoto.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center p-4">
                    <Upload className="w-5 h-5 text-gray-300 mb-1" />
                    <p className="text-gray-400 text-xs">Upload logo</p>
                    <p className="text-gray-300 text-[10px]">512×512px</p>
                  </div>
                )}
                {isUploadingPhoto && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </label>
              <input id="photo-upload" type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={isUploadingPhoto} />
            </div>

            {/* Cover */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Cover</Label>
              <label htmlFor="cover-photo-upload"
                className={`relative block w-full aspect-square rounded-xl overflow-hidden cursor-pointer transition-all ${
                  coverPhoto ? 'border border-gray-200 hover:border-[#513012]/40' : 'border-2 border-dashed border-gray-200 hover:border-[#513012]/40 bg-gray-50/50'
                } ${isUploadingCover ? 'pointer-events-none' : ''}`}>
                {coverPhoto ? (
                  <>
                    <Image src={resolveUrl(coverPhoto.photo_url)} alt="Cover" fill sizes="200px" priority className="object-cover" />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 bg-black/20 transition-all">
                      <div className="bg-white/90 rounded-full px-2.5 py-1 flex items-center gap-1 shadow">
                        <Camera className="w-3 h-3 text-[#513012]" /><span className="text-xs font-semibold text-[#513012]">Change</span>
                      </div>
                    </div>
                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteConfirmId(coverPhoto.id); }}
                      disabled={isDeletingPhoto === coverPhoto.id}
                      className="absolute top-1.5 right-1.5 bg-red-500 hover:bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center shadow z-10">
                      {isDeletingPhoto === coverPhoto.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-center p-4">
                    <Upload className="w-5 h-5 text-gray-300 mb-1" />
                    <p className="text-gray-400 text-xs">Upload cover</p>
                    <p className="text-gray-300 text-[10px]">1200×630px</p>
                  </div>
                )}
                {isUploadingCover && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </label>
              <input id="cover-photo-upload" type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={isUploadingCover} />
            </div>
          </div>
        </SettingsSection>
      </div>

      {/* ── ROW 2: Tax (left) + Opening Hours (right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">

        {/* Tax & Compliance */}
        <SettingsSection icon={<Receipt size={18} />} title="Tax & Compliance" description="VAT rate and PAN/VAT for invoices">
          <div className="space-y-4">
            {/* VAT */}
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
              <Label className="text-xs font-semibold text-gray-600">VAT Rate (%)</Label>
              <div className="flex gap-2">
                <Input type="number" min={0} max={100} step={0.5} value={vatPercent}
                  onChange={(e) => setVatPercent(e.target.value)}
                  className="h-10 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 bg-white" />
                <Button onClick={handleSaveVat} disabled={isSavingVat}
                  className="bg-[#513012] hover:bg-[#3f250e] text-white text-sm font-semibold h-10 px-4 rounded-xl shrink-0">
                  {isSavingVat ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-[11px] text-gray-400">Default: 13% (Nepal standard)</p>
              {vatSuccess && <Alert type="success" msg={vatSuccess} />}
            </div>

            {/* PAN/VAT */}
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
              <Label className="text-xs font-semibold text-gray-600">PAN / VAT Number</Label>
              <div className="flex gap-2">
                <Input type="text" value={panVatNumber} onChange={(e) => setPanVatNumber(e.target.value)}
                  placeholder="e.g. 123456789"
                  className="h-10 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 bg-white" maxLength={50} />
                <Button onClick={handleSavePanVat} disabled={isSavingPanVat}
                  className="bg-[#513012] hover:bg-[#3f250e] text-white text-sm font-semibold h-10 px-4 rounded-xl shrink-0">
                  {isSavingPanVat ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-[11px] text-gray-400">Required on bills per Nepali tax law</p>
              {panVatSuccess && <Alert type="success" msg={panVatSuccess} />}
            </div>
          </div>
        </SettingsSection>

        {/* Opening Hours */}
   <SettingsSection icon={<Clock size={18} />} title="Opening Hours" description="Set your opening and peak hours for customers">
  <div className="space-y-4">
    
    {/* List of peak hour windows */}
    <div className="space-y-3">
      {peakWindows.map((win, idx) => (
        <div key={idx} className="rounded-xl border border-gray-200 bg-gray-50/50 p-4">
          
          {/* Time Row */}
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">Start Time</label>
              <select
                value={win.start}
                onChange={(e) => {
                  const updated = [...peakWindows];
                  updated[idx] = { ...updated[idx], start: e.target.value };
                  setPeakWindows(updated);
                }}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#513012] focus:outline-none"
              >
                {TIME_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-gray-600 mb-1 block">End Time</label>
              <select
                value={win.end}
                onChange={(e) => {
                  const updated = [...peakWindows];
                  updated[idx] = { ...updated[idx], end: e.target.value };
                  setPeakWindows(updated);
                }}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm focus:border-[#513012] focus:outline-none"
              >
                {TIME_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Days Row */}
          <div>
            <label className="text-xs font-medium text-gray-600 mb-1.5 block">
              Days (leave empty for all days)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map(day => {
                const selected = win.days.includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => {
                      const updated = [...peakWindows];
                      const days = selected
                        ? updated[idx].days.filter(d => d !== day.value)
                        : [...updated[idx].days, day.value];
                      updated[idx] = { ...updated[idx], days };
                      setPeakWindows(updated);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                      selected
                        ? 'bg-[#513012] text-white'
                        : 'bg-white text-gray-600 border border-gray-200 hover:border-[#513012]/40'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Remove Button */}
          {peakWindows.length > 0 && (
            <div className="flex justify-end mt-3">
              <button
                type="button"
                onClick={() => setPeakWindows(peakWindows.filter((_, i) => i !== idx))}
                className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1"
              >
                <X size={12} /> Remove this window
              </button>
            </div>
          )}
        </div>
      ))}
    </div>

    {/* Add Window Button */}
    <button
      type="button"
      onClick={() => setPeakWindows([...peakWindows, { start: '18:00', end: '20:00', days: [] }])}
      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border-2 border-dashed border-gray-300 text-sm text-gray-500 hover:border-[#513012]/40 hover:text-[#513012] transition"
    >
      <Plus size={16} /> Add Another Peak Hour Window
    </button>

    <p className="text-[11px] text-gray-400">
      Peak hours are shown on your public page to help customers know when you're busiest.
    </p>

    {peakHoursSuccess && <Alert type="success" msg={peakHoursSuccess} />}

    <div className="flex justify-end">
      <Button onClick={handleSavePeakHours} disabled={isSavingPeakHours}
        className="bg-[#513012] hover:bg-[#3f250e] text-white text-sm font-semibold h-10 px-5 rounded-xl">
        {isSavingPeakHours ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : <><Save className="mr-2 h-4 w-4" />Save Hours</>}
      </Button>
    </div>
  </div>
</SettingsSection>
      </div>

      {/* ── ROW 3: Online Ordering + QR Location ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <OnlineOrderingToggle restaurantId={restaurantId} />
        <QrLocationToggle restaurantId={restaurantId} />
      </div>

      {/* ── ROW 4: Location (full width) ── */}
      <SettingsSection icon={<MapPin size={18} />} title="Location" description="Pin your restaurant on the map for customer discovery">
        <LocationSettings
          restaurantId={Number(restaurantId) || 0}
          initialLatitude={restaurant?.latitude ? String(restaurant.latitude) : null}
          initialLongitude={restaurant?.longitude ? String(restaurant.longitude) : null}
          initialAddress={restaurant?.address}
          restaurantName={restaurant?.name}
          onUpdate={() => setLocationUpdated((p) => !p)}
        />
      </SettingsSection>

      {/* Delete Confirm Dialog */}
      {deleteConfirmId && (
        <>
          <div className="fixed inset-0 z-50" style={{ background: 'rgba(30,15,2,0.6)', backdropFilter: 'blur(3px)' }} onClick={() => setDeleteConfirmId(null)} />
          <div className="fixed z-50 rounded-2xl shadow-2xl p-6 w-full max-w-sm" style={{ background: '#fffdf8', border: '1px solid rgba(184,147,106,0.3)', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: '#fdf0f0' }}>
                <Trash2 size={28} style={{ color: '#dc2626' }} />
              </div>
            </div>
            <h2 className="text-center font-bold text-xl mb-2" style={{ color: '#513012', fontFamily: 'Georgia, serif' }}>Delete Photo?</h2>
            <div className="flex items-center gap-2 my-3">
              <div className="h-px flex-1" style={{ background: 'rgba(184,147,106,0.3)' }} />
              <span style={{ color: '#b8936a', fontSize: 12 }}>⚠️</span>
              <div className="h-px flex-1" style={{ background: 'rgba(184,147,106,0.3)' }} />
            </div>
            <div className="rounded-xl p-4 mb-5 text-sm text-center" style={{ background: '#fdf0f0', border: '1px solid #dc262630', color: '#922b21' }}>
              <p>This photo will be permanently removed. You can upload a new one anytime.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setDeleteConfirmId(null)} className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: 'transparent', border: '1.5px solid rgba(184,147,106,0.5)', color: '#9a7458', cursor: 'pointer' }}>Cancel</button>
              <button onClick={() => handleDeletePhoto(deleteConfirmId)} className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={{ background: '#dc2626', color: '#fff', border: 'none', cursor: 'pointer' }}>Delete</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}