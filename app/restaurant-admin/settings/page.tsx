'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Upload, Save, Trash2, Loader2,MapPin, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import Image from 'next/image';
import { apiFetch } from '@/lib/api';
import { useRequirePermission } from '@/hooks/usePermission';
import CustomDomainSettings from '@/components/restaurant-admin/CustomDomainSettings'
import { Skeleton } from '@/components/ui/skeleton'
import LocationSettings from '@/components/restaurant-admin/LocationSettings'; 

interface RestaurantData {
  id: number;
  name: string;
  address: string;
  city: string;
  zip: string;
  availability: string | null;
  status: boolean;
  photos: { id: number; photo_url: string; purpose: string }[];
  latitude?: string | number | null
    longitude?: string | number | null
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
    <div className={`flex items-center gap-3 p-4 rounded-xl text-sm border ${
      type === 'success'
        ? 'bg-green-50 border-green-200 text-green-700'
        : 'bg-red-50 border-red-200 text-red-700'
    }`}>
      {type === 'success'
        ? <CheckCircle2 className="w-5 h-5 shrink-0" />
        : <AlertCircle className="w-5 h-5 shrink-0" />}
      {msg}
    </div>
  );
}

export default function GlobalSettingsPage() {
  const [restaurant, setRestaurant]       = useState<RestaurantData | null>(null);
  const [form, setForm]                   = useState({ name: '', address: '', city: '', zip: '' });
  const [loadingPage, setLoadingPage]     = useState(true);
  const [isSaving, setIsSaving]           = useState(false);

 const [locationUpdated, setLocationUpdated] = useState(false);
const [isUploadingPhoto, setIsUploadingPhoto] = useState(false); 
const [isUploadingCover, setIsUploadingCover] = useState(false); 
const [isDeletingPhoto, setIsDeletingPhoto] = useState<number | null>(null); 


  const [error, setError]                 = useState('');
  const [successMsg, setSuccessMsg]       = useState('');
  const coverPhoto = restaurant?.photos?.find(p => p.purpose === 'cover');
const logoPhoto = restaurant?.photos?.find(p => p.purpose === 'logo');
const [isEnterprisePlan, setIsEnterprisePlan] = useState(false);

  const [pw, setPw]             = useState({ password1: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError, setPwError]   = useState('');

  useRequirePermission('globalSettings');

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
  const fetchRestaurant = async () => {
    try {
      setLoadingPage(true);
      const res  = await apiFetch(`/api/v1/restaurant/${restaurantId}/`);
      if (!res.ok) { setError('Failed to load restaurant data.'); return; }
      const raw  = await res.json();
      const data: RestaurantData = raw.data ?? raw;
      setRestaurant(data);
      setForm({
        name:    data.name    ?? '',
        address: data.address ?? '',
        city:    data.city    ?? '',
        zip:     data.zip     ?? '',
      });
    } catch {
      setError('Network error loading restaurant.');
    } finally {
      setLoadingPage(false);
    }
  };

  const handleSaveInfo = async () => {
    if (!restaurantId) return;
    setIsSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch(`/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        body:   JSON.stringify({
          name:    form.name,
          address: form.address,
          city:    form.city,
          zip:     form.zip || null,
        }),
      });
      if (!res.ok) { setError('Failed to save.'); return; }
      const raw  = await res.json();
      const data = raw.data ?? raw;
      setRestaurant(data);
      setSuccessMsg('✅ Restaurant info saved successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Network error while saving.');
    } finally {
      setIsSaving(false);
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
    const file = await compressImage(rawFile); // 👈 yaha pani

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
  const handlePasswordSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSuccess('');
    setPwError('');
    if (pw.password1.length < 8) { setPwError('Password must be at least 8 characters.'); return; }
    if (pw.password1 !== pw.confirm) { setPwError('Passwords do not match.'); return; }
    setPwSaving(true);
    try {
      const res  = await apiFetch('/api/v1/user/me/', {
        method: 'PATCH',
        body:   JSON.stringify({ password1: pw.password1 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail ?? data?.password1?.[0] ?? JSON.stringify(data));
      setPwSuccess('✅ Password updated successfully!');
      setPw({ password1: '', confirm: '' });
    } catch (e: any) {
      setPwError(e.message);
    } finally {
      setPwSaving(false);
    }
  };

if (loadingPage) {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      {/* Header Skeleton */}
      <div>
        <Skeleton className="h-9 w-48 bg-gray-200" />
        <Skeleton className="h-5 w-72 mt-1 bg-gray-200" />
      </div>

     
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-40 bg-gray-200" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl p-8 text-center">
              <Skeleton className="w-14 h-14 rounded-full bg-gray-200" />
              <Skeleton className="h-4 w-32 mt-2 bg-gray-200" />
            </div>
            <div className="flex justify-center">
              <Skeleton className="h-10 w-32 bg-gray-200" />
            </div>
          </CardContent>
        </Card>

        {/* Cover Photo Card Skeleton */}
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-40 bg-gray-200" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 rounded-2xl p-8 text-center">
              <Skeleton className="w-14 h-14 rounded-full bg-gray-200" />
              <Skeleton className="h-4 w-32 mt-2 bg-gray-200" />
            </div>
            <div className="flex justify-center">
              <Skeleton className="h-10 w-40 bg-gray-200" />
            </div>
          </CardContent>
        </Card>

        {/* Restaurant Info Card Skeleton */}
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48 bg-gray-200" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Skeleton className="h-4 w-32 bg-gray-200" />
              <Skeleton className="h-10 w-full bg-gray-200" />
            </div>
            <div className="space-y-1">
              <Skeleton className="h-4 w-32 bg-gray-200" />
              <Skeleton className="h-20 w-full bg-gray-200" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Skeleton className="h-4 w-16 bg-gray-200" />
                <Skeleton className="h-10 w-full bg-gray-200" />
              </div>
              <div className="space-y-1">
                <Skeleton className="h-4 w-20 bg-gray-200" />
                <Skeleton className="h-10 w-full bg-gray-200" />
              </div>
            </div>
            <Skeleton className="h-10 w-full bg-gray-200" />
          </CardContent>
        </Card>

        {/* Change Password Card Skeleton */}
        <Card className="max-w-lg">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Skeleton className="w-5 h-5 rounded-full bg-gray-200" />
              <Skeleton className="h-6 w-40 bg-gray-200" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-1">
                <Skeleton className="h-4 w-32 bg-gray-200" />
                <Skeleton className="h-10 w-full bg-gray-200" />
              </div>
              <div className="space-y-1">
                <Skeleton className="h-4 w-40 bg-gray-200" />
                <Skeleton className="h-10 w-full bg-gray-200" />
              </div>
              <Skeleton className="h-10 w-full bg-gray-200" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

   return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      {isEnterprisePlan && <CustomDomainSettings />}
    
      <div>
        <h2 className="text-3xl font-bold text-secondary">Global Settings</h2>
        <p className="text-gray-600 mt-1">Manage your restaurant profile, location, and account</p>
      </div>

      {error && <Alert type="error" msg={error} />}
      {successMsg && <Alert type="success" msg={successMsg} />}

   
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        <Card>
          <CardHeader>
            <CardTitle className="text-secondary font-bold">Restaurant Logo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {logoPhoto ? (
              <div className="relative group w-full h-48">
             <Image 
  src={logoPhoto.photo_url} 
  alt="Logo" 
  fill 
  sizes="(max-width: 1024px) 100vw, 50vw" 
  className="object-contain rounded-lg border border-gray-200 bg-white p-2" 
/>

                <button
                  onClick={() => handleDeletePhoto(logoPhoto.id)}
                  disabled={isDeletingPhoto === logoPhoto.id}
                  className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-7 h-7 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                >
                  {isDeletingPhoto === logoPhoto.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-secondary/20 rounded-2xl p-8 text-center bg-gray-50/50">
                <Upload className="w-8 h-8 text-secondary mb-2" />
                <p className="text-secondary text-sm font-medium">No logo uploaded yet</p>
              </div>
            )}
            <div className="flex justify-center">
              <label htmlFor="photo-upload" className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-secondary text-secondary text-sm font-medium cursor-pointer hover:bg-secondary/5 transition-colors ${isUploadingPhoto ? 'opacity-50 pointer-events-none' : ''}`}>
                {isUploadingPhoto ? <><Loader2 className="h-4 w-4 animate-spin" /> Uploading...</> : <><Upload className="h-4 w-4" /> {logoPhoto ? 'Change Logo' : 'Upload Logo'}</>}
              </label>
              <input id="photo-upload" type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} disabled={isUploadingPhoto} />
            </div>
          </CardContent>
        </Card>

        {/* Cover Photo Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-secondary font-bold">Cover Photo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {coverPhoto ? (
              <div className="relative group w-full h-48">
                <Image src={coverPhoto.photo_url}
                 alt="Cover photo" fill 
                 sizes="(max-width: 1024px) 100vw, 50vw" 
                   priority  
                   className="object-cover rounded-lg border border-gray-200" />
                <button
                  onClick={() => handleDeletePhoto(coverPhoto.id)}
                  disabled={isDeletingPhoto === coverPhoto.id}
                  className="absolute top-2 right-2 bg-red-500 text-white rounded-full w-7 h-7 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                >
                  {isDeletingPhoto === coverPhoto.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-secondary/20 rounded-2xl p-8 text-center bg-gray-50/50">
                <Upload className="w-8 h-8 text-secondary mb-2" />
                <p className="text-secondary text-sm font-medium">No cover photo uploaded yet</p>
              </div>
            )}
            <div className="flex justify-center">
              <label htmlFor="cover-photo-upload" className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-secondary text-secondary text-sm font-medium cursor-pointer hover:bg-secondary/5 transition-colors ${isUploadingCover ? 'opacity-50 pointer-events-none' : ''}`}>
                {isUploadingCover ? <><Loader2 className="h-4 w-4 animate-spin" /> Uploading...</> : <><Upload className="h-4 w-4" /> {coverPhoto ? 'Change Cover' : 'Upload Cover'}</>}
              </label>
              <input id="cover-photo-upload" type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} disabled={isUploadingCover} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="bg-gray-50/50 border-b">
          <CardTitle className="flex items-center gap-2 text-secondary font-bold">
            <MapPin className="w-5 h-5" /> Restaurant Location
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-secondary font-bold">Restaurant Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label>Restaurant Name <span className="text-red-500">*</span></Label>
                <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Restaurant name" />
              </div>
              <div className="space-y-1">
                <Label>Address <span className="text-red-500">*</span></Label>
                <Textarea value={form.address} rows={3} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="Full address" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>City <span className="text-red-500">*</span></Label>
                  <Input value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} placeholder="Kathmandu" />
                </div>
                <div className="space-y-1">
                  <Label>ZIP Code</Label>
                  <Input value={form.zip} onChange={e => setForm({ ...form, zip: e.target.value })} placeholder="44600" />
                </div>
              </div>
              <Button onClick={handleSaveInfo} disabled={isSaving} className="w-full bg-secondary hover:bg-secondary/90">
                {isSaving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : <><Save className="mr-2 h-4 w-4" /> Save Changes</>}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-secondary font-bold">
                <Lock className="w-5 h-5" /> Change Password
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pwSuccess && <div className="mb-4"><Alert type="success" msg={pwSuccess} /></div>}
              {pwError && <div className="mb-4"><Alert type="error" msg={pwError} /></div>}

              <form onSubmit={handlePasswordSave} className="space-y-4">
                <div className="space-y-1">
                  <Label>New Password <span className="text-red-500">*</span></Label>
                  <Input type="password" value={pw.password1} required onChange={e => setPw({ ...pw, password1: e.target.value })} placeholder="Min 8 characters" />
                </div>
                <div className="space-y-1">
                  <Label>Confirm Password <span className="text-red-500">*</span></Label>
                  <Input type="password" value={pw.confirm} required onChange={e => setPw({ ...pw, confirm: e.target.value })} placeholder="Repeat new password" />
                  {pw.confirm && pw.confirm !== pw.password1 && <p className="text-xs text-red-500 mt-1">Passwords do not match</p>}
                  {pw.confirm && pw.confirm === pw.password1 && pw.password1.length >= 8 && <p className="text-xs text-green-600 mt-1">✓ Passwords match</p>}
                </div>
                <Button type="submit" disabled={pwSaving || pw.password1 !== pw.confirm || pw.password1.length < 8} className="w-full bg-secondary hover:bg-secondary/90">
                  {pwSaving ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Updating...</> : 'Update Password'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}