'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, Trash2, Loader2, MapPin, CheckCircle2, AlertCircle, Save, Building2, Image as ImageIcon, Globe, Hash, Receipt, Camera } from 'lucide-react';
import Image from 'next/image';
import { apiFetch } from '@/lib/api';
import { Skeleton } from '@/components/ui/skeleton';
import LocationSettings from '@/components/restaurant-admin/LocationSettings';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import OnlineOrderingToggle from '@/components/restaurant-admin/OnlineOrderingToggle';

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
}

async function compressImage(file: File, targetSizeKB = 300, maxWidth = 1600): Promise<File> {
  if (file.size / 1024 <= targetSizeKB) return file;
  const imageBitmap = await createImageBitmap(file);
  let { width, height } = imageBitmap;
  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(imageBitmap, 0, 0, width, height);
  let quality = 0.9;
  let blob: Blob | null = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  );
  while (blob && blob.size / 1024 > targetSizeKB && quality > 0.1) {
    quality -= 0.1;
    blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality),
    );
  }
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.[^/.]+$/, '.jpg'), {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
}

function resolveUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  const base = process.env.NEXT_PUBLIC_API_URL ?? '';
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

/* ───────── Reusable section component ───────── */

function SettingsSection({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4 sm:pb-5 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#513012]/5 text-[#513012]">
            {icon}
          </div>
          <div>
            <h3 className="text-[#513012] font-bold text-sm sm:text-base">{title}</h3>
            {description && (
              <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{description}</p>
            )}
          </div>
        </div>
      </div>
      <div className="px-5 sm:px-6 py-5 sm:py-6">
        {children}
      </div>
    </div>
  );
}

/* ───────── Alert ───────── */

function Alert({ type, msg }: { type: 'success' | 'error'; msg: string }) {
  return (
    <div
      className={`flex items-start gap-2.5 p-3 sm:p-4 rounded-xl text-xs sm:text-sm border ${
        type === 'success'
          ? 'bg-green-50 border-green-200 text-green-700'
          : 'bg-red-50 border-red-200 text-red-700'
      }`}
    >
      {type === 'success' ? (
        <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
      ) : (
        <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
      )}
      <span className="leading-relaxed">{msg}</span>
    </div>
  );
}

/* ───────── Main Page ───────── */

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
  const logoPhoto = restaurant?.photos?.find((p) => p.purpose === 'logo');

  const [restaurantForm, setRestaurantForm] = useState({ name: '', address: '', city: '', zip: '' });
  const [isSavingInfo, setIsSavingInfo] = useState(false);
  const [infoSuccess, setInfoSuccess] = useState('');

  const [vatPercent, setVatPercent] = useState<string>('13');
  const [isSavingVat, setIsSavingVat] = useState(false);
  const [vatSuccess, setVatSuccess] = useState('');

  const [panVatNumber, setPanVatNumber] = useState('');
  const [isSavingPanVat, setIsSavingPanVat] = useState(false);
  const [panVatSuccess, setPanVatSuccess] = useState('');


  const handleLocationUpdate = () => {
    setLocationUpdated((prev) => !prev);
  };
  const restaurantId =
    typeof window !== 'undefined' ? localStorage.getItem('restaurant_id') : null;

  useEffect(() => {
    if (!restaurantId) {
      setError('Restaurant ID not found. Please login again.');
      setLoadingPage(false);
      return;
    }
    fetchRestaurant();
  }, []);

  useEffect(() => {
    if (restaurant) {
      setRestaurantForm({
        name: restaurant.name ?? '',
        address: restaurant.address ?? '',
        city: restaurant.city ?? '',
        zip: restaurant.zip ?? '',
      });
      setVatPercent(String(restaurant.vat_percentage ?? 13));
      setPanVatNumber(restaurant.pan_vat_number ?? '');
    }
  }, [restaurant]);

  const handleSaveRestaurantInfo = async () => {
    if (!restaurantId) return;
    setIsSavingInfo(true);
    setError('');
    setInfoSuccess('');
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: restaurantForm.name,
          address: restaurantForm.address,
          city: restaurantForm.city,
          zip: restaurantForm.zip || null,
        }),
      });
      if (!res.ok) {
        setError('Failed to save restaurant info.');
        return;
      }
      const raw = await res.json();
      setRestaurant(raw.data ?? raw);
      setInfoSuccess('Restaurant info saved successfully!');
      setTimeout(() => setInfoSuccess(''), 3000);
    } catch {
      setError('Network error while saving.');
    } finally {
      setIsSavingInfo(false);
    }
  };

  const handleSaveVat = async () => {
    if (!restaurantId) return;
    const val = parseFloat(vatPercent);
    if (isNaN(val) || val < 0 || val > 100) {
      setError('VAT percentage must be between 0 and 100.');
      return;
    }
    setIsSavingVat(true);
    setError('');
    setVatSuccess('');
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ vat_percentage: val }),
      });
      if (!res.ok) {
        setError('Failed to save VAT percentage.');
        return;
      }
      const raw = await res.json();
      setRestaurant(raw.data ?? raw);
      setVatSuccess('VAT percentage updated!');
      setTimeout(() => setVatSuccess(''), 3000);
    } catch {
      setError('Network error while saving VAT.');
    } finally {
      setIsSavingVat(false);
    }
  };

  const handleSavePanVat = async () => {
    if (!restaurantId) return;
    setIsSavingPanVat(true);
    setError('');
    setPanVatSuccess('');
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        body: JSON.stringify({ pan_vat_number: panVatNumber }),
      });
      if (!res.ok) {
        setError('Failed to save PAN/VAT number.');
        return;
      }
      const raw = await res.json();
      setRestaurant(raw.data ?? raw);
      setPanVatSuccess('PAN/VAT number saved!');
      setTimeout(() => setPanVatSuccess(''), 3000);
    } catch {
      setError('Network error while saving PAN/VAT.');
    } finally {
      setIsSavingPanVat(false);
    }
  };

  const fetchRestaurant = async () => {
    try {
      setLoadingPage(true);
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`);
      if (!res.ok) {
        setError('Failed to load restaurant data.');
        return;
      }
      const raw = await res.json();
      const data: RestaurantData = raw.data ?? raw;
      setRestaurant(data);
    } catch {
      setError('Network error loading restaurant.');
    } finally {
      setLoadingPage(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !restaurantId) return;
    setIsUploadingPhoto(true);
    setError('');
    try {
      const file = await compressImage(rawFile);
      const formData = new FormData();
      formData.append('type', 'restaurant');
      formData.append('object_id', restaurantId);
      formData.append('photo', file);
      formData.append('purpose', 'logo');

      const existingLogo = restaurant?.photos?.find((p) => p.purpose === 'logo');

      const res = existingLogo
        ? await apiFetch(`/api/v1/photo/${existingLogo.id}/`, { method: 'PATCH', body: formData })
        : await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });

      if (!res.ok) {
        setError(`Photo upload failed (${res.status}).`);
        return;
      }
      await fetchRestaurant();
      setSuccessMsg('Logo updated successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Network error uploading photo.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile || !restaurantId) return;
    setIsUploadingCover(true);
    setError('');
    try {
      const file = await compressImage(rawFile);
      const formData = new FormData();
      formData.append('type', 'restaurant');
      formData.append('object_id', restaurantId);
      formData.append('photo', file);
      formData.append('purpose', 'cover');

      const existingCover = restaurant?.photos?.find((p) => p.purpose === 'cover');

      const res = existingCover
        ? await apiFetch(`/api/v1/photo/${existingCover.id}/`, { method: 'PATCH', body: formData })
        : await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });

      if (!res.ok) {
        setError(`Cover photo upload failed (${res.status}).`);
        return;
      }
      await fetchRestaurant();
      setSuccessMsg('Cover photo updated successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Network error uploading cover photo.');
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleDeletePhoto = async (photoId: number) => {
    setDeleteConfirmId(null);
    setIsDeletingPhoto(photoId);
    try {
      const res = await apiFetch(`/api/v1/photo/${photoId}/`, { method: 'DELETE' });
      if (!res.ok && res.status !== 204) {
        setError('Failed to delete photo.');
        return;
      }
      setRestaurant((prev) =>
        prev ? { ...prev, photos: prev.photos.filter((p) => p.id !== photoId) } : prev,
      );
      setSuccessMsg('Photo deleted.');
      setTimeout(() => setSuccessMsg(''), 2000);
    } catch {
      setError('Network error deleting photo.');
    } finally {
      setIsDeletingPhoto(null);
    }
  };

  /* ─────── Loading skeleton ─────── */

  if (loadingPage) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-4xl mx-auto space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48 bg-gray-200" />
          <Skeleton className="h-4 w-72 bg-gray-200" />
        </div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <Skeleton className="w-9 h-9 rounded-xl bg-gray-200" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-36 bg-gray-200" />
                <Skeleton className="h-3 w-48 bg-gray-200" />
              </div>
            </div>
            <div className="space-y-3">
              <Skeleton className="h-10 w-full bg-gray-200" />
              <Skeleton className="h-10 w-full bg-gray-200" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const isBranch = !!restaurant?.parent;

  /* ─────── Branch view ─────── */

  if (isBranch) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-4xl mx-auto space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#513012]">Branch Settings</h1>
          <p className="text-gray-500 text-sm">Manage online delivery for your branch</p>
        </div>

        {error && <Alert type="error" msg={error} />}

        <SettingsSection
          icon={<Receipt size={18} />}
          title="VAT / Tax Settings"
          description="View the VAT rate set by the brand owner"
        >
          <div className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 border border-gray-100">
            <span className="text-3xl font-extrabold text-[#513012]">
              {restaurant?.vat_percentage ?? 13}%
            </span>
            <div>
              <p className="text-sm font-semibold text-gray-700">VAT Rate</p>
              <p className="text-xs text-gray-400">Contact your brand owner to change this rate</p>
            </div>
          </div>
        </SettingsSection>

        <OnlineOrderingToggle restaurantId={restaurantId} />
      </div>
    );
  }

  /* ─────── Owner view ─────── */

  const initials = (restaurant?.name?.charAt(0) || 'R').toUpperCase();

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-4xl mx-auto space-y-6">

      {/* ─── Page Header with visual anchor ─── */}
      <div className="flex items-start gap-4">
        {logoPhoto ? (
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden border-2 border-gray-200 shrink-0">
            <Image
              src={resolveUrl(logoPhoto.photo_url)}
              alt="Logo"
              width={64}
              height={64}
              className="w-full h-full object-contain bg-gray-50"
            />
          </div>
        ) : (
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#513012] to-[#513012]/70 flex items-center justify-center text-white text-xl sm:text-2xl font-extrabold shrink-0 shadow-md">
            {initials}
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#513012] truncate">
            {restaurant?.name || 'Restaurant Settings'}
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">
            Manage your restaurant profile, branding, tax, and location
          </p>
        </div>
      </div>

      {/* ─── Alerts ─── */}
      {error && <Alert type="error" msg={error} />}
      {successMsg && <Alert type="success" msg={successMsg} />}
      {infoSuccess && <Alert type="success" msg={infoSuccess} />}

      {/* ═══════════ SECTION 1: Restaurant Information ═══════════ */}
      <SettingsSection
        icon={<Building2 size={18} />}
        title="Restaurant Information"
        description="Your restaurant's public details and contact info"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600">
              Restaurant Name <span className="text-red-500">*</span>
            </Label>
            <Input
              value={restaurantForm.name}
              onChange={(e) => setRestaurantForm({ ...restaurantForm, name: e.target.value })}
              placeholder="e.g. Namasta Restaurant"
              className="h-10 sm:h-11 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-gray-600">
              Address <span className="text-red-500">*</span>
            </Label>
            <Textarea
              value={restaurantForm.address}
              rows={3}
              onChange={(e) => setRestaurantForm({ ...restaurantForm, address: e.target.value })}
              placeholder="Full street address"
              className="text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">
                City <span className="text-red-500">*</span>
              </Label>
              <Input
                value={restaurantForm.city}
                onChange={(e) => setRestaurantForm({ ...restaurantForm, city: e.target.value })}
                placeholder="Kathmandu"
                className="h-10 sm:h-11 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-600">ZIP Code</Label>
              <Input
                value={restaurantForm.zip}
                onChange={(e) => setRestaurantForm({ ...restaurantForm, zip: e.target.value })}
                placeholder="44600"
                className="h-10 sm:h-11 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              onClick={handleSaveRestaurantInfo}
              disabled={isSavingInfo}
              className="bg-[#513012] hover:bg-[#3f250e] text-white text-sm font-semibold h-10 sm:h-11 px-6 rounded-xl transition-colors"
            >
              {isSavingInfo ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
              ) : (
                <><Save className="mr-2 h-4 w-4" /> Save Info</>
              )}
            </Button>
          </div>
        </div>
      </SettingsSection>

      {/* ═══════════ SECTION 2: Branding ═══════════ */}
      <SettingsSection
        icon={<ImageIcon size={18} />}
        title="Branding"
        description="Click on any image to upload a new one instantly"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Logo */}
          <div className="space-y-3">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Logo</Label>
            <label
              htmlFor="photo-upload"
              className={`relative block w-full aspect-[4/3] rounded-xl overflow-hidden cursor-pointer transition-all ${
                logoPhoto ? 'border border-gray-200 hover:border-[#513012]/40' : 'border-2 border-dashed border-gray-200 hover:border-[#513012]/40 bg-gray-50/50'
              } ${isUploadingPhoto ? 'pointer-events-none' : ''}`}
            >
              {logoPhoto ? (
                <>
                  <Image
                    src={resolveUrl(logoPhoto.photo_url)}
                    alt="Logo"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-contain p-3"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex flex-col items-center justify-center opacity-0 hover:opacity-100">
                    <div className="bg-white/90 rounded-full px-3 py-1.5 flex items-center gap-1.5 shadow-lg">
                      <Camera className="w-4 h-4 text-[#513012]" />
                      <span className="text-xs font-semibold text-[#513012]">Change</span>
                    </div>
                  </div>
                  {/* Delete button - stays on top of everything */}
                  <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteConfirmId(logoPhoto.id); }}
                    disabled={isDeletingPhoto === logoPhoto.id}
                    className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center shadow-lg z-10"
                  >
                    {isDeletingPhoto === logoPhoto.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center p-8 text-center h-full">
                  <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                    <Upload className="w-5 h-5 text-gray-400" />
                  </div>
                  <p className="text-gray-400 text-sm font-medium">Click to upload logo</p>
                  <p className="text-gray-300 text-xs mt-1">Recommended: 512x512px</p>
                </div>
              )}
              {/* Uploading overlay */}
              {isUploadingPhoto && (
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-8 h-8 text-white animate-spin" />
                  <span className="text-white text-xs font-medium">Uploading...</span>
                </div>
              )}
            </label>
            <input id="photo-upload" type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={isUploadingPhoto} />
          </div>

          {/* Cover */}
          <div className="space-y-3">
            <Label className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Cover Photo</Label>
            <label
              htmlFor="cover-photo-upload"
              className={`relative block w-full aspect-[4/3] rounded-xl overflow-hidden cursor-pointer transition-all ${
                coverPhoto ? 'border border-gray-200 hover:border-[#513012]/40' : 'border-2 border-dashed border-gray-200 hover:border-[#513012]/40 bg-gray-50/50'
              } ${isUploadingCover ? 'pointer-events-none' : ''}`}
            >
              {coverPhoto ? (
                <>
                  <Image
                    src={resolveUrl(coverPhoto.photo_url)}
                    alt="Cover"
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    priority
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-all flex flex-col items-center justify-center opacity-0 hover:opacity-100">
                    <div className="bg-white/90 rounded-full px-3 py-1.5 flex items-center gap-1.5 shadow-lg">
                      <Camera className="w-4 h-4 text-[#513012]" />
                      <span className="text-xs font-semibold text-[#513012]">Change</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); setDeleteConfirmId(coverPhoto.id); }}
                    disabled={isDeletingPhoto === coverPhoto.id}
                    className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center shadow-lg z-10"
                  >
                    {isDeletingPhoto === coverPhoto.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center p-8 text-center h-full">
                  <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                    <Upload className="w-5 h-5 text-gray-400" />
                  </div>
                  <p className="text-gray-400 text-sm font-medium">Click to upload cover</p>
                  <p className="text-gray-300 text-xs mt-1">Recommended: 1200x630px</p>
                </div>
              )}
              {isUploadingCover && (
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-8 h-8 text-white animate-spin" />
                  <span className="text-white text-xs font-medium">Uploading...</span>
                </div>
              )}
            </label>
            <input id="cover-photo-upload" type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={isUploadingCover} />
          </div>
        </div>
      </SettingsSection>

      {/* ═══════════ SECTION 3: Tax & Compliance ═══════════ */}
      <SettingsSection
        icon={<Receipt size={18} />}
        title="Tax & Compliance"
        description="VAT rate and PAN/VAT registration - required for invoices"
      >
        <div className="space-y-5">
          {/* VAT */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">VAT Rate (%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={vatPercent}
                  onChange={(e) => setVatPercent(e.target.value)}
                  className="h-10 sm:h-11 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 bg-white"
                />
                <p className="text-[11px] text-gray-400">
                  Applied to all orders. Default: 13% (Nepal standard).
                </p>
              </div>
              <Button
                onClick={handleSaveVat}
                disabled={isSavingVat}
                className="bg-[#513012] hover:bg-[#3f250e] text-white text-sm font-semibold h-10 sm:h-11 px-5 rounded-xl transition-colors shrink-0"
              >
                {isSavingVat ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
                ) : (
                  <><Save className="mr-2 h-4 w-4" /> Save VAT</>
                )}
              </Button>
            </div>
            {vatSuccess && (
              <div className="mt-3">
                <Alert type="success" msg={vatSuccess} />
              </div>
            )}
          </div>

          {/* PAN / VAT */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 space-y-1.5">
                <Label className="text-xs font-semibold text-gray-600">PAN / VAT Number</Label>
                <Input
                  type="text"
                  value={panVatNumber}
                  onChange={(e) => setPanVatNumber(e.target.value)}
                  placeholder="e.g. 123456789"
                  className="h-10 sm:h-11 text-sm rounded-xl border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 bg-white"
                  maxLength={50}
                />
                <p className="text-[11px] text-gray-400">
                  Required on printed bills per Nepali tax law. Displayed on invoices and public page.
                </p>
              </div>
              <Button
                onClick={handleSavePanVat}
                disabled={isSavingPanVat}
                className="bg-[#513012] hover:bg-[#3f250e] text-white text-sm font-semibold h-10 sm:h-11 px-5 rounded-xl transition-colors shrink-0"
              >
                {isSavingPanVat ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
                ) : (
                  <><Save className="mr-2 h-4 w-4" /> Save PAN/VAT</>
                )}
              </Button>
            </div>
            {panVatSuccess && (
              <div className="mt-3">
                <Alert type="success" msg={panVatSuccess} />
              </div>
            )}
          </div>
        </div>
      </SettingsSection>

      {/* ═══════════ SECTION 4: Online Ordering ═══════════ */}
      <OnlineOrderingToggle restaurantId={restaurantId} />

      {/* ═══════════ SECTION 5: Location ═══════════ */}
      <SettingsSection
        icon={<MapPin size={18} />}
        title="Location"
        description="Pin your restaurant on the map for customer discovery"
      >
        <LocationSettings
          restaurantId={Number(restaurantId) || 0}
          initialLatitude={restaurant?.latitude ? String(restaurant.latitude) : null}
          initialLongitude={restaurant?.longitude ? String(restaurant.longitude) : null}
          initialAddress={restaurant?.address}
          restaurantName={restaurant?.name}
          onUpdate={handleLocationUpdate}
        />
      </SettingsSection>

      {/* ─── Delete Photo Confirmation Dialog ─── */}
      {deleteConfirmId && (
        <>
          <div
            className="fixed inset-0 z-50"
            style={{ background: 'rgba(30,15,2,0.6)', backdropFilter: 'blur(3px)' }}
            onClick={() => setDeleteConfirmId(null)}
          />
          <div
            className="fixed z-50 rounded-2xl shadow-2xl p-6 w-full max-w-sm"
            style={{
              background: '#fffdf8',
              border: '1px solid rgba(184,147,106,0.3)',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: '#fdf0f0' }}>
                <Trash2 size={28} style={{ color: '#dc2626' }} />
              </div>
            </div>
            <h2
              className="text-center font-bold text-xl mb-2"
              style={{ color: '#513012', fontFamily: 'Georgia, serif' }}
            >
              Delete Photo?
            </h2>
            <div className="flex items-center gap-2 my-3">
              <div className="h-px flex-1" style={{ background: 'rgba(184,147,106,0.3)' }} />
              <span style={{ color: '#b8936a', fontSize: 12 }}>⚠️</span>
              <div className="h-px flex-1" style={{ background: 'rgba(184,147,106,0.3)' }} />
            </div>
            <div
              className="rounded-xl p-4 mb-5 text-sm text-center"
              style={{ background: '#fdf0f0', border: '1px solid #dc262630', color: '#922b21' }}
            >
              <p>This photo will be permanently removed. You can upload a new one anytime.</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="flex-1 py-3 rounded-xl font-semibold text-sm"
                style={{ background: 'transparent', border: '1.5px solid rgba(184,147,106,0.5)', color: '#9a7458', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeletePhoto(deleteConfirmId)}
                className="flex-1 py-3 rounded-xl font-bold text-sm"
                style={{ background: '#dc2626', color: '#fff', border: 'none', cursor: 'pointer' }}
              >
                Delete
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
