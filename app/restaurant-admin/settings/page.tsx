'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, Trash2, Loader2, MapPin, CheckCircle2, AlertCircle, Save, Building2, Image as ImageIcon, Globe } from 'lucide-react';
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
}

async function compressImage(
  file: File,
  targetSizeKB = 300,
  maxWidth = 1600,
): Promise<File> {
  if (file.size / 1024 <= targetSizeKB) {
    return file;
  }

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

function Alert({ type, msg }: { type: 'success' | 'error'; msg: string }) {
  return (
    <div className={`flex items-start gap-2.5 p-3 sm:p-4 rounded-xl text-xs sm:text-sm border ${
      type === 'success'
        ? 'bg-green-50 border-green-200 text-green-700'
        : 'bg-red-50 border-red-200 text-red-700'
    }`}>
      {type === 'success'
        ? <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
        : <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />}
      <span className="leading-relaxed">{msg}</span>
    </div>
  );
}

export default function GlobalSettingsPage() {
  const [restaurant, setRestaurant]       = useState<RestaurantData | null>(null);
  const [loadingPage, setLoadingPage]     = useState(true);

  const [locationUpdated, setLocationUpdated] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState<number | null>(null);

  const [error, setError]                 = useState('');
  const [successMsg, setSuccessMsg]       = useState('');
  const coverPhoto = restaurant?.photos?.find(p => p.purpose === 'cover');
  const logoPhoto = restaurant?.photos?.find(p => p.purpose === 'logo');
  const [isEnterprisePlan, setIsEnterprisePlan] = useState(false);

  const [restaurantForm, setRestaurantForm] = useState({ name: '', address: '', city: '', zip: '' });
  const [isSavingInfo, setIsSavingInfo] = useState(false);
  const [infoSuccess, setInfoSuccess] = useState('');

  const handleLocationUpdate = () => {
    setLocationUpdated(prev => !prev);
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
    }
  }, [restaurant]);

  useEffect(() => {
    const checkPlan = async () => {
      try {
        const res = await apiFetch('/api/v1/subscription/subscriptions/current/')
        const data = await res.json()
        const planName = data?.current_subscription?.plan?.name?.toLowerCase() ?? ''
        setIsEnterprisePlan(planName.includes('enterprise'))
      } catch {}
    }
    checkPlan()
  }, [])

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
      if (!res.ok) { setError('Failed to save restaurant info.'); return; }
      const raw = await res.json();
      setRestaurant(raw.data ?? raw);
      setInfoSuccess('✅ Restaurant info saved successfully!');
      setTimeout(() => setInfoSuccess(''), 3000);
    } catch {
      setError('Network error while saving.');
    } finally {
      setIsSavingInfo(false);
    }
  };

  const fetchRestaurant = async () => {
    try {
      setLoadingPage(true);
      const res  = await apiFetch(`/api/v1/restaurant/${restaurantId}/`);
      if (!res.ok) { setError('Failed to load restaurant data.'); return; }
      const raw  = await res.json();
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

      const existingLogo = restaurant?.photos?.find(p => p.purpose === 'logo');

      const res = existingLogo
        ? await apiFetch(`/api/v1/photo/${existingLogo.id}/`, { method: 'PATCH', body: formData })
        : await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });

      if (!res.ok) { setError(`Photo upload failed (${res.status}).`); return; }
      await fetchRestaurant();
      setSuccessMsg('✅ Logo updated successfully!');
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

      const existingCover = restaurant?.photos?.find(p => p.purpose === 'cover');

      const res = existingCover
        ? await apiFetch(`/api/v1/photo/${existingCover.id}/`, { method: 'PATCH', body: formData })
        : await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });

      if (!res.ok) { setError(`Cover photo upload failed (${res.status}).`); return; }
      await fetchRestaurant();
      setSuccessMsg('✅ Cover photo updated successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Network error uploading cover photo.');
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleDeletePhoto = async (photoId: number) => {
    if (!confirm('Delete this photo?')) return;
    setIsDeletingPhoto(photoId);
    try {
      const res = await apiFetch(`/api/v1/photo/${photoId}/`, { method: 'DELETE' });
      if (!res.ok && res.status !== 204) { setError('Failed to delete photo.'); return; }
      setRestaurant(prev =>
        prev ? { ...prev, photos: prev.photos.filter(p => p.id !== photoId) } : prev
      );
      setSuccessMsg('Photo deleted.');
      setTimeout(() => setSuccessMsg(''), 2000);
    } catch {
      setError('Network error deleting photo.');
    } finally {
      setIsDeletingPhoto(null);
    }
  };

  if (loadingPage) {
    return (
      <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
        {/* Header Skeleton */}
        <div className="space-y-1.5">
          <Skeleton className="h-6 sm:h-9 w-32 sm:w-48 bg-gray-200" />
          <Skeleton className="h-3 sm:h-5 w-48 sm:w-72 bg-gray-200" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* Logo Card Skeleton */}
          <Card className="shadow-sm">
            <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
              <Skeleton className="h-5 sm:h-6 w-32 sm:w-40 bg-gray-200" />
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl p-6 sm:p-8 text-center">
                <Skeleton className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gray-200" />
                <Skeleton className="h-3 sm:h-4 w-24 sm:w-32 mt-2 bg-gray-200" />
              </div>
              <div className="flex justify-center">
                <Skeleton className="h-9 sm:h-10 w-28 sm:w-32 bg-gray-200" />
              </div>
            </CardContent>
          </Card>

          {/* Cover Photo Card Skeleton */}
          <Card className="shadow-sm">
            <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
              <Skeleton className="h-5 sm:h-6 w-32 sm:w-40 bg-gray-200" />
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl p-6 sm:p-8 text-center">
                <Skeleton className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gray-200" />
                <Skeleton className="h-3 sm:h-4 w-24 sm:w-32 mt-2 bg-gray-200" />
              </div>
              <div className="flex justify-center">
                <Skeleton className="h-9 sm:h-10 w-32 sm:w-40 bg-gray-200" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Restaurant Info Card Skeleton */}
        <Card className="shadow-sm">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
            <Skeleton className="h-5 sm:h-6 w-40 sm:w-48 bg-gray-200" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3 sm:h-4 w-24 sm:w-32 bg-gray-200" />
              <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200" />
              <Skeleton className="h-20 sm:h-24 w-full bg-gray-200" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Skeleton className="h-3 sm:h-4 w-12 sm:w-16 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
              </div>
            </div>
            <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
          </CardContent>
        </Card>

        {/* Location Card Skeleton */}
        <Card className="shadow-sm">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
            <Skeleton className="h-5 sm:h-6 w-40 sm:w-48 bg-gray-200" />
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6">
            <Skeleton className="h-48 sm:h-64 w-full bg-gray-200" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const isBranch = !!restaurant?.parent;

  // Branch managers see only the Online Delivery toggle
  if (isBranch) {
    return (
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-8">
        <div>
          <h2 className="text-3xl font-bold text-secondary">Branch Settings</h2>
          <p className="text-gray-600 mt-1">Manage online delivery for your branch</p>
        </div>

        {error && <Alert type="error" msg={error} />}

        <OnlineOrderingToggle restaurantId={restaurantId} />
      </div>
    );
  }

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <Globe className="w-5 h-5 sm:w-6 sm:h-6" /> Global Settings
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm">Manage your restaurant information, logo, cover photo, and location</p>
      </div>

      {/* Messages */}
      {error && <Alert type="error" msg={error} />}
      {successMsg && <Alert type="success" msg={successMsg} />}
      {infoSuccess && <Alert type="success" msg={infoSuccess} />}

      {/* Restaurant Information */}
      <Card>
        <CardHeader>
          <CardTitle className="text-secondary font-bold">Restaurant Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>Restaurant Name <span className="text-red-500">*</span></Label>
            <Input value={restaurantForm.name} onChange={e => setRestaurantForm({ ...restaurantForm, name: e.target.value })} placeholder="Restaurant name" />
          </div>
          <div className="space-y-1">
            <Label>Address <span className="text-red-500">*</span></Label>
            <Textarea value={restaurantForm.address} rows={3} onChange={e => setRestaurantForm({ ...restaurantForm, address: e.target.value })} placeholder="Full address" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>City <span className="text-red-500">*</span></Label>
              <Input value={restaurantForm.city} onChange={e => setRestaurantForm({ ...restaurantForm, city: e.target.value })} placeholder="Kathmandu" />
            </div>
            <div className="space-y-1">
              <Label>ZIP Code</Label>
              <Input value={restaurantForm.zip} onChange={e => setRestaurantForm({ ...restaurantForm, zip: e.target.value })} placeholder="44600" />
            </div>
          </div>
          <Button onClick={handleSaveRestaurantInfo} disabled={isSavingInfo} className="w-full bg-secondary hover:bg-secondary/90">
            {isSavingInfo ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : <><Save className="mr-2 h-4 w-4" /> Save Restaurant Info</>}
          </Button>
        </CardContent>
      </Card>

      {/* Online Ordering Toggle */}
      <OnlineOrderingToggle restaurantId={restaurantId} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        <Card>
          <CardHeader>
            <CardTitle className="text-secondary font-bold">Restaurant Logo</CardTitle>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
            {logoPhoto ? (
              <div className="relative group w-full h-40 sm:h-48 bg-gray-50 rounded-xl overflow-hidden border border-gray-200">
                <Image
                  src={logoPhoto.photo_url}
                  alt="Logo"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-contain p-2"
                />
                <button
                  onClick={() => handleDeletePhoto(logoPhoto.id)}
                  disabled={isDeletingPhoto === logoPhoto.id}
                  className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm disabled:opacity-50"
                >
                  {isDeletingPhoto === logoPhoto.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-xl p-6 sm:p-8 text-center bg-gray-50/50">
                <Upload className="w-8 h-8 text-gray-400 mb-2" />
                <p className="text-gray-400 text-xs sm:text-sm font-medium">No logo uploaded yet</p>
              </div>
            )}
            <div className="flex justify-center">
              <label htmlFor="photo-upload" className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border border-[#513012] text-[#513012] text-xs sm:text-sm font-medium cursor-pointer hover:bg-[#513012]/5 transition-colors ${isUploadingPhoto ? 'opacity-50 pointer-events-none' : ''}`}>
                {isUploadingPhoto ? <><Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" /> Uploading...</> : <><Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {logoPhoto ? 'Change Logo' : 'Upload Logo'}</>}
              </label>
              <input id="photo-upload" type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={isUploadingPhoto} />
            </div>
          </CardContent>
        </Card>

        {/* Cover Photo Card */}
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4">
            <CardTitle className="flex items-center gap-2 text-sm sm:text-base text-[#513012]">
              <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5" /> Cover Photo
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
            {coverPhoto ? (
              <div className="relative group w-full h-40 sm:h-48 bg-gray-50 rounded-xl overflow-hidden border border-gray-200">
                <Image
                  src={coverPhoto.photo_url}
                  alt="Cover photo"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  priority
                  className="object-cover"
                />
                <button
                  onClick={() => handleDeletePhoto(coverPhoto.id)}
                  disabled={isDeletingPhoto === coverPhoto.id}
                  className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-7 h-7 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm disabled:opacity-50"
                >
                  {isDeletingPhoto === coverPhoto.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-xl p-6 sm:p-8 text-center bg-gray-50/50">
                <Upload className="w-8 h-8 text-gray-400 mb-2" />
                <p className="text-gray-400 text-xs sm:text-sm font-medium">No cover photo uploaded yet</p>
              </div>
            )}
            <div className="flex justify-center">
              <label htmlFor="cover-photo-upload" className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg border border-[#513012] text-[#513012] text-xs sm:text-sm font-medium cursor-pointer hover:bg-[#513012]/5 transition-colors ${isUploadingCover ? 'opacity-50 pointer-events-none' : ''}`}>
                {isUploadingCover ? <><Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-spin" /> Uploading...</> : <><Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {coverPhoto ? 'Change Cover' : 'Upload Cover'}</>}
              </label>
              <input id="cover-photo-upload" type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={isUploadingCover} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Restaurant Information */}
      <Card className="shadow-sm hover:shadow-md transition-shadow">
        <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4">
          <CardTitle className="flex items-center gap-2 text-sm sm:text-base text-[#513012]">
            <Building2 className="w-4 h-4 sm:w-5 sm:h-5" /> Restaurant Information
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-3 sm:space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs sm:text-sm font-medium text-gray-700">Restaurant Name <span className="text-red-500">*</span></Label>
            <Input 
              value={restaurantForm.name} 
              onChange={e => setRestaurantForm({ ...restaurantForm, name: e.target.value })} 
              placeholder="Restaurant name"
              className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs sm:text-sm font-medium text-gray-700">Address <span className="text-red-500">*</span></Label>
            <Textarea 
              value={restaurantForm.address} 
              rows={3} 
              onChange={e => setRestaurantForm({ ...restaurantForm, address: e.target.value })} 
              placeholder="Full address"
              className="text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs sm:text-sm font-medium text-gray-700">City <span className="text-red-500">*</span></Label>
              <Input 
                value={restaurantForm.city} 
                onChange={e => setRestaurantForm({ ...restaurantForm, city: e.target.value })} 
                placeholder="Kathmandu"
                className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs sm:text-sm font-medium text-gray-700">ZIP Code</Label>
              <Input 
                value={restaurantForm.zip} 
                onChange={e => setRestaurantForm({ ...restaurantForm, zip: e.target.value })} 
                placeholder="44600"
                className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
              />
            </div>
          </div>
          <Button 
            onClick={handleSaveRestaurantInfo} 
            disabled={isSavingInfo} 
            className="w-full bg-[#513012] hover:bg-[#3f250e] text-white rounded-lg h-9 sm:h-10 text-sm font-medium transition-colors"
          >
            {isSavingInfo ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : <><Save className="mr-2 h-4 w-4" /> Save Restaurant Info</>}
          </Button>
        </CardContent>
      </Card>

      {/* Location Settings */}
      <Card className="shadow-sm hover:shadow-md transition-shadow overflow-hidden">
        <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4 bg-gray-50/50 border-b border-gray-100">
          <CardTitle className="flex items-center gap-2 text-sm sm:text-base text-[#513012]">
            <MapPin className="w-4 h-4 sm:w-5 sm:h-5" /> Restaurant Location
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <LocationSettings
            restaurantId={Number(restaurantId) || 0}
            initialLatitude={restaurant?.latitude ? String(restaurant.latitude) : null}
            initialLongitude={restaurant?.longitude ? String(restaurant.longitude) : null}
            initialAddress={restaurant?.address}
            restaurantName={restaurant?.name}
            onUpdate={handleLocationUpdate}
          />
        </CardContent>
      </Card>
    </div>
  );
}