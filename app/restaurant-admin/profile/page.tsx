'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Save, Loader2, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useRequirePermission } from '@/hooks/usePermission';
import { Skeleton } from '@/components/ui/skeleton';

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

export default function ProfilePage() {
  const [restaurant, setRestaurant]       = useState<RestaurantData | null>(null);
  const [form, setForm]                   = useState({ name: '', address: '', city: '', zip: '' });
  const [loadingPage, setLoadingPage]     = useState(true);
  const [isSaving, setIsSaving]           = useState(false);

  const [error, setError]                 = useState('');
  const [successMsg, setSuccessMsg]       = useState('');

  const [pw, setPw]             = useState({ password1: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError, setPwError]   = useState('');

  useRequirePermission('globalSettings');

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
      <div className="px-2 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 sm:space-y-8">
        {/* Header Skeleton */}
        <div>
          <Skeleton className="h-9 w-48 bg-gray-200" />
          <Skeleton className="h-5 w-72 mt-1 bg-gray-200" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Restaurant Info Card Skeleton */}
          <div className="lg:col-span-2">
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
          </div>

          {/* Change Password Card Skeleton */}
          <div className="lg:col-span-1">
            <Card className="h-full">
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
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <div>
        <h2 className="text-3xl font-bold text-secondary">Profile</h2>
        <p className="text-gray-600 mt-1">Manage your restaurant information and account password</p>
      </div>

      {error && <Alert type="error" msg={error} />}
      {successMsg && <Alert type="success" msg={successMsg} />}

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