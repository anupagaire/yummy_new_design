'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Save, Loader2, Lock, CheckCircle2, AlertCircle, Camera, User, Mail, Phone, MapPin, UserCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useRequirePermission } from '@/hooks/usePermission';
import { useAuth } from '@/context/AuthContext';
import { Skeleton } from '@/components/ui/skeleton';

interface UserProfile {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  contact_no: string;
  address: string;
  avatar: string | null;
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

export default function ProfilePage() {
  const { refetchProfile } = useAuth();
  const [profile, setProfile]           = useState<UserProfile | null>(null);
  const [form, setForm]                 = useState({ first_name: '', last_name: '', contact_no: '', address: '' });
  const [loadingPage, setLoadingPage]   = useState(true);
  const [isSaving, setIsSaving]         = useState(false);
  const [error, setError]               = useState('');
  const [successMsg, setSuccessMsg]     = useState('');

  const [pw, setPw]             = useState({ password1: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError, setPwError]   = useState('');

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoadingPage(true);
      const res = await apiFetch('/api/v1/user/me/');
      if (!res.ok) { setError('Failed to load profile.'); return; }
      const raw = await res.json();
      const data: UserProfile = raw.data ?? raw;
      setProfile(data);
      setForm({
        first_name: data.first_name ?? '',
        last_name:  data.last_name  ?? '',
        contact_no: data.contact_no ?? '',
        address:    data.address    ?? '',
      });
    } catch {
      setError('Network error loading profile.');
    } finally {
      setLoadingPage(false);
    }
  };

  const handleSaveProfile = async () => {
    setIsSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch('/api/v1/user/me/', {
        method: 'PATCH',
        body:   JSON.stringify({
          first_name: form.first_name,
          last_name:  form.last_name,
          contact_no: form.contact_no,
          address:    form.address,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data?.detail ?? data?.message ?? 'Failed to save profile.');
        return;
      }
      const raw = await res.json();
      const data = raw.data ?? raw;
      setProfile(data);
      setSuccessMsg('✅ Profile updated successfully!');
      refetchProfile().catch(() => {});
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Network error while saving.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await apiFetch('/api/v1/user/me/', {
        method: 'PATCH',
        body: formData,
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data?.detail ?? data?.avatar?.[0] ?? 'Failed to upload avatar.');
        return;
      }
      const raw = await res.json();
      const data = raw.data ?? raw;
      setProfile(data);
      setSuccessMsg('✅ Profile picture updated!');
      refetchProfile().catch(() => {});
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch {
      setError('Network error uploading avatar.');
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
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

  const initials = (profile?.first_name?.charAt(0) || profile?.email?.charAt(0) || 'U').toUpperCase();

  if (loadingPage) {
    return (
      <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-6xl mx-auto">
        {/* Header Skeleton */}
        <div className="space-y-1.5">
          <Skeleton className="h-6 sm:h-9 w-32 sm:w-48 bg-gray-200" />
          <Skeleton className="h-3 sm:h-5 w-48 sm:w-72 bg-gray-200" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Profile Info Card Skeleton */}
          <div className="lg:col-span-2">
            <Card className="shadow-sm">
              <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
                <Skeleton className="h-5 sm:h-6 w-40 sm:w-48 bg-gray-200" />
              </CardHeader>
              <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
                <div className="flex items-center gap-4 pb-4 border-b border-gray-100">
                  <Skeleton className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gray-200" />
                  <div className="space-y-1">
                    <Skeleton className="h-3 sm:h-4 w-24 sm:w-32 bg-gray-200" />
                    <Skeleton className="h-2 sm:h-3 w-32 sm:w-40 bg-gray-200" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 sm:h-4 w-20 sm:w-24 bg-gray-200" />
                    <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
                  </div>
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 sm:h-4 w-20 sm:w-24 bg-gray-200" />
                    <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Skeleton className="h-3 sm:h-4 w-12 sm:w-16 bg-gray-200" />
                  <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
                </div>

                <div className="space-y-1.5">
                  <Skeleton className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200" />
                  <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
                </div>

                <div className="space-y-1.5">
                  <Skeleton className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200" />
                  <Skeleton className="h-16 sm:h-20 w-full bg-gray-200" />
                </div>

                <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
              </CardContent>
            </Card>
          </div>

          {/* Change Password Card Skeleton */}
          <div className="lg:col-span-1">
            <Card className="shadow-sm h-full">
              <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gray-200" />
                  <Skeleton className="h-5 sm:h-6 w-32 sm:w-40 bg-gray-200" />
                </div>
              </CardHeader>
              <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6">
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 sm:h-4 w-24 sm:w-32 bg-gray-200" />
                    <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
                  </div>
                  <div className="space-y-1.5">
                    <Skeleton className="h-3 sm:h-4 w-32 sm:w-40 bg-gray-200" />
                    <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
                  </div>
                  <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#513012] flex items-center gap-2">
          <UserCircle className="w-5 h-5 sm:w-6 sm:h-6" /> Profile
        </h2>
        <p className="text-gray-500 text-xs sm:text-sm">Manage your personal information and account password</p>
      </div>

      {/* Messages */}
      {error && <Alert type="error" msg={error} />}
      {successMsg && <Alert type="success" msg={successMsg} />}

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Profile Information - Left Column (2/3) */}
        <div className="lg:col-span-2">
          <Card className="shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4">
              <CardTitle className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#513012]">
                <User className="w-4 h-4 sm:w-5 sm:h-5" /> Personal Information
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-3 sm:space-y-4">
              {/* Avatar Upload */}
              <div className="flex items-center gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-gray-100">
                <div className="relative group">
                  {profile?.avatar ? (
                    <img 
                      src={profile.avatar} 
                      alt="Profile" 
                      className="w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-full object-cover border-2 border-gray-200" 
                    />
                  ) : (
                    <div className="w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-full bg-gradient-to-br from-[#513012] to-[#513012]/70 flex items-center justify-center text-white text-xl sm:text-2xl font-bold border-2 border-gray-200">
                      {initials}
                    </div>
                  )}
                  <button 
                    onClick={() => fileInputRef.current?.click()} 
                    disabled={uploadingAvatar}
                    className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    {uploadingAvatar ? <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 text-white animate-spin" /> : <Camera className="w-4 h-4 sm:w-5 sm:h-5 text-white" />}
                  </button>
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-medium text-gray-700">Profile Picture</p>
                  <p className="text-[10px] sm:text-xs text-gray-400">Click to upload a new photo</p>
                  <input 
                    ref={fileInputRef} 
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleAvatarUpload} 
                    disabled={uploadingAvatar} 
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs sm:text-sm font-medium text-gray-700">First Name <span className="text-red-500">*</span></Label>
                  <Input 
                    value={form.first_name} 
                    onChange={e => setForm({ ...form, first_name: e.target.value })} 
                    placeholder="First name"
                    className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs sm:text-sm font-medium text-gray-700">Last Name</Label>
                  <Input 
                    value={form.last_name} 
                    onChange={e => setForm({ ...form, last_name: e.target.value })} 
                    placeholder="Last name"
                    className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-medium text-gray-700">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input 
                    value={profile?.email ?? ''} 
                    disabled 
                    className="pl-9 h-9 sm:h-10 text-sm rounded-lg bg-gray-50 border-gray-200 text-gray-500"
                  />
                </div>
                <p className="text-[10px] sm:text-xs text-gray-400">Email cannot be changed from here</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-medium text-gray-700">Phone Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input 
                    value={form.contact_no} 
                    onChange={e => setForm({ ...form, contact_no: e.target.value })} 
                    placeholder="+977 98XXXXXXXX"
                    className="pl-9 h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-medium text-gray-700">Address</Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 text-gray-400 h-4 w-4" />
                  <Textarea 
                    value={form.address} 
                    rows={3} 
                    onChange={e => setForm({ ...form, address: e.target.value })} 
                    placeholder="Your address"
                    className="pl-9 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20 resize-none"
                  />
                </div>
              </div>

              <Button 
                onClick={handleSaveProfile} 
                disabled={isSaving} 
                className="w-full bg-[#513012] hover:bg-[#3f250e] text-white rounded-lg h-9 sm:h-10 text-sm font-medium transition-colors"
              >
                {isSaving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : <><Save className="mr-2 h-4 w-4" /> Save Profile</>}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Change Password - Right Column (1/3) */}
        <div className="lg:col-span-1">
          <Card className="shadow-sm hover:shadow-md transition-shadow h-full">
            <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4">
              <CardTitle className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#513012]">
                <Lock className="w-4 h-4 sm:w-5 sm:h-5" /> Change Password
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6">
              {pwSuccess && <div className="mb-3 sm:mb-4"><Alert type="success" msg={pwSuccess} /></div>}
              {pwError && <div className="mb-3 sm:mb-4"><Alert type="error" msg={pwError} /></div>}

              <form onSubmit={handlePasswordSave} className="space-y-3 sm:space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs sm:text-sm font-medium text-gray-700">New Password <span className="text-red-500">*</span></Label>
                  <Input 
                    type="password" 
                    value={pw.password1} 
                    required 
                    onChange={e => setPw({ ...pw, password1: e.target.value })} 
                    placeholder="Min 8 characters"
                    className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs sm:text-sm font-medium text-gray-700">Confirm Password <span className="text-red-500">*</span></Label>
                  <Input 
                    type="password" 
                    value={pw.confirm} 
                    required 
                    onChange={e => setPw({ ...pw, confirm: e.target.value })} 
                    placeholder="Repeat new password"
                    className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                  {pw.confirm && pw.confirm !== pw.password1 && (
                    <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" /> Passwords do not match
                    </p>
                  )}
                  {pw.confirm && pw.confirm === pw.password1 && pw.password1.length >= 8 && (
                    <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Passwords match
                    </p>
                  )}
                </div>
                <Button 
                  type="submit" 
                  disabled={pwSaving || pw.password1 !== pw.confirm || pw.password1.length < 8} 
                  className="w-full bg-[#513012] hover:bg-[#3f250e] text-white rounded-lg h-9 sm:h-10 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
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