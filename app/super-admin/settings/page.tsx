'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CheckCircle2, AlertCircle, Loader2, User, Lock, Eye, EyeOff, Mail, Phone, MapPin, UserCircle } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton'

interface SimpleRole {
  id: number;
  name: string;
}

interface UserProfile {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  contact_no: string;
  address: string;
  roles?: SimpleRole[];
  avatar: string | null;
  restaurant: number | null;
}

function Alert({ type, msg }: { type: 'success' | 'error'; msg: string }) {
  return (
    <div className={`flex items-center gap-2 sm:gap-3 p-3 sm:p-4 rounded-xl text-xs sm:text-sm border ${
      type === 'success'
        ? 'bg-green-50 border-green-200 text-green-700'
        : 'bg-red-50 border-red-200 text-red-700'
    }`}>
      {type === 'success'
        ? <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
        : <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />}
      <span className="leading-relaxed">{msg}</span>
    </div>
  );
}

export default function SettingsPage() {
  const [user,    setUser]    = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const [profile, setProfile] = useState({
    email: '', first_name: '', last_name: '', contact_no: '', address: '',
  });
  const [profileSaving,  setProfileSaving]  = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError,   setProfileError]   = useState('');

  const [pw, setPw]           = useState({ password1: '', confirm: '' });
  const [showPw1, setShowPw1] = useState(false);
  const [showPw2, setShowPw2] = useState(false);
  const [pwSaving,  setPwSaving]  = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError,   setPwError]   = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const res  = await apiFetch('/api/v1/user/me/');
        const raw  = await res.json();
        if (!res.ok) throw new Error(raw?.detail ?? 'Failed to load profile');
        const data = raw.data ?? raw; 
        setUser(data);
        setProfile({
          email:      data.email      ?? '',
          first_name: data.first_name ?? '',
          last_name:  data.last_name  ?? '',
          contact_no: data.contact_no ?? '',
          address:    data.address    ?? '',
        });
      } catch (e: any) {
        setProfileError(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSuccess('');
    setProfileError('');
    try {
      const res  = await apiFetch('/api/v1/user/me/', {
        method: 'PATCH',
        body:   JSON.stringify({
          email:      profile.email,
          first_name: profile.first_name,
          last_name:  profile.last_name,
          contact_no: profile.contact_no || null,
          address:    profile.address,
        }),
      });
      const raw  = await res.json();
      if (!res.ok) throw new Error(raw?.detail ?? raw?.email?.[0] ?? JSON.stringify(raw));
      const data = raw.data ?? raw;
      setUser(prev => prev ? { ...prev, ...data } : prev);
      const stored = localStorage.getItem('user');
      if (stored) localStorage.setItem('user', JSON.stringify({ ...JSON.parse(stored), ...data }));
      setProfileSuccess('✅ Profile updated successfully!');
      setTimeout(() => setProfileSuccess(''), 3000);
    } catch (e: any) {
      setProfileError(e.message);
    } finally {
      setProfileSaving(false);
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
      const raw  = await res.json();
      if (!res.ok) throw new Error(raw?.detail ?? raw?.password1?.[0] ?? JSON.stringify(raw));
      setPwSuccess('✅ Password updated successfully!');
      setPw({ password1: '', confirm: '' });
      setTimeout(() => setPwSuccess(''), 3000);
    } catch (e: any) {
      setPwError(e.message);
    } finally {
      setPwSaving(false);
    }
  };

  if (loading) return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8">
      {/* Header Skeleton */}
      <div className="space-y-2 mb-6">
        <Skeleton className="h-7 sm:h-9 w-40 sm:w-48 bg-gray-200" />
        <Skeleton className="h-3 sm:h-4 w-48 sm:w-64 bg-gray-200" />
      </div>

      {/* Two Column Skeleton Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Profile Card Skeleton */}
        <Card className="shadow-sm">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6">
            <div className="flex items-center gap-2">
              <Skeleton className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gray-200" />
              <Skeleton className="h-5 sm:h-6 w-32 sm:w-40 bg-gray-200" />
            </div>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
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
                <Skeleton className="h-3 sm:h-4 w-24 sm:w-32 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
              </div>

              <div className="space-y-1.5">
                <Skeleton className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
              </div>

              <div className="space-y-1.5">
                <Skeleton className="h-3 sm:h-4 w-16 sm:w-20 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
              </div>

              <Skeleton className="h-9 sm:h-10 w-full bg-gray-200 rounded-lg" />
            </div>
          </CardContent>
        </Card>

        {/* Password Card Skeleton */}
        <Card className="shadow-sm">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6">
            <div className="flex items-center gap-2">
              <Skeleton className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gray-200" />
              <Skeleton className="h-5 sm:h-6 w-32 sm:w-40 bg-gray-200" />
            </div>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Skeleton className="h-3 sm:h-4 w-24 sm:w-32 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
              </div>

              <div className="space-y-1.5">
                <Skeleton className="h-3 sm:h-4 w-32 sm:w-40 bg-gray-200" />
                <Skeleton className="h-9 sm:h-10 w-full bg-gray-200" />
              </div>

              <Skeleton className="h-9 sm:h-10 w-full bg-gray-200 rounded-lg" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8">
      {/* Header */}
      <div className="space-y-1 mb-6">
        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">Account Settings</h1>
        <p className="text-sm sm:text-base text-gray-500">Update your profile and password</p>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Profile Card - Left Column */}
        <Card className="shadow-sm hover:shadow-md transition-shadow h-fit">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4">
            <CardTitle className="flex items-center gap-2 text-sm sm:text-base text-gray-800">
              <UserCircle className="w-4 h-4 sm:w-5 sm:h-5 text-[#513012]" />
              Profile Information
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
            {profileSuccess && <Alert type="success" msg={profileSuccess} />}
            {profileError   && <Alert type="error"   msg={profileError}   />}

            <form onSubmit={handleProfileSave} className="space-y-3 sm:space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs sm:text-sm font-medium text-gray-700">First Name</Label>
                  <Input 
                    value={profile.first_name}
                    onChange={e => setProfile({ ...profile, first_name: e.target.value })}
                    placeholder="First name"
                    className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs sm:text-sm font-medium text-gray-700">Last Name</Label>
                  <Input 
                    value={profile.last_name}
                    onChange={e => setProfile({ ...profile, last_name: e.target.value })}
                    placeholder="Last name"
                    className="h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-medium text-gray-700">
                  Email Address <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input 
                    type="email" 
                    required 
                    value={profile.email}
                    onChange={e => setProfile({ ...profile, email: e.target.value })}
                    placeholder="your@email.com"
                    className="pl-9 h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-medium text-gray-700">Phone</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input 
                    value={profile.contact_no}
                    onChange={e => setProfile({ ...profile, contact_no: e.target.value })}
                    placeholder="+977 98XXXXXXXX"
                    className="pl-9 h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-medium text-gray-700">Address</Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input 
                    value={profile.address}
                    onChange={e => setProfile({ ...profile, address: e.target.value })}
                    placeholder="Your address"
                    className="pl-9 h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                disabled={profileSaving}
                className="w-full bg-[#513012] hover:bg-[#3f250e] text-white font-medium rounded-lg h-9 sm:h-10 text-sm transition-colors"
              >
                {profileSaving
                  ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Saving…</>
                  : 'Save Profile'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Password Card - Right Column */}
        <Card className="shadow-sm hover:shadow-md transition-shadow h-fit">
          <CardHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4">
            <CardTitle className="flex items-center gap-2 text-sm sm:text-base text-gray-800">
              <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-[#513012]" />
              Change Password
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4 sm:pb-6 space-y-4">
            {pwSuccess && <Alert type="success" msg={pwSuccess} />}
            {pwError   && <Alert type="error"   msg={pwError}   />}

            <form onSubmit={handlePasswordSave} className="space-y-3 sm:space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-medium text-gray-700">
                  New Password <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Input 
                    type={showPw1 ? 'text' : 'password'} 
                    required
                    value={pw.password1} 
                    placeholder="Min 8 characters"
                    onChange={e => setPw({ ...pw, password1: e.target.value })}
                    className="pr-10 h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowPw1(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showPw1 ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-medium text-gray-700">
                  Confirm New Password <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Input 
                    type={showPw2 ? 'text' : 'password'} 
                    required
                    value={pw.confirm} 
                    placeholder="Repeat new password"
                    onChange={e => setPw({ ...pw, confirm: e.target.value })}
                    className="pr-10 h-9 sm:h-10 text-sm rounded-lg border-gray-200 focus:border-[#513012] focus:ring-[#513012]/20"
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowPw2(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showPw2 ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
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
                className="w-full bg-[#513012] hover:bg-[#3f250e] text-white font-medium rounded-lg h-9 sm:h-10 text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {pwSaving
                  ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" /> Updating…</>
                  : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}