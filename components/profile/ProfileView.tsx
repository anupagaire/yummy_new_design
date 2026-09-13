'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle, Camera, CheckCircle2, Clock3, Loader2, Lock, Mail, MapPin,
  Phone, Save, ShieldCheck, User,
} from 'lucide-react';

import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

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
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 p-3 sm:p-4 rounded-xl text-xs sm:text-sm border ${
        type === 'success'
          ? 'bg-green-50 border-green-200 text-green-700'
          : 'bg-red-50 border-red-200 text-red-700'
      }`}
    >
      {type === 'success'
        ? <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />
        : <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5" />}
      <span className="leading-relaxed">{msg}</span>
    </div>
  );
}

/**
 * Profile surface shared by every role (admin, kitchen, waiter, billing).
 *
 * Email is the login identity, so changing it requires confirming the new
 * address first: the request mails a one-time link, and only `/profile?email_change_token=…`
 * applies the change.
 */
export default function ProfileView() {
  const { refetchProfile, logout, currentUser } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [form, setForm] = useState({ first_name: '', last_name: '', contact_no: '', address: '' });
  const [loadingPage, setLoadingPage] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [pw, setPw] = useState({ password1: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwSuccess, setPwSuccess] = useState('');
  const [pwError, setPwError] = useState('');

  const [emailForm, setEmailForm] = useState({ new_email: '', current_password: '' });
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailSuccess, setEmailSuccess] = useState('');

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchProfile = useCallback(async () => {
    try {
      setLoadingPage(true);
      const res = await apiFetch('/api/v1/user/me/');
      if (!res.ok) { setError('Failed to load profile.'); return; }
      const raw = await res.json();
      const data: UserProfile = raw.data ?? raw;
      setProfile(data);
      setForm({
        first_name: data.first_name ?? '',
        last_name: data.last_name ?? '',
        contact_no: data.contact_no ?? '',
        address: data.address ?? '',
      });
    } catch {
      setError('Network error loading profile.');
    } finally {
      setLoadingPage(false);
    }
  }, []);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  // Confirm a pending email change when the user lands from the mailed link.
  useEffect(() => {
    const token = searchParams.get('email_change_token');
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        setEmailSaving(true);
        const res = await apiFetch('/api/v1/user/email-change-confirm/', {
          method: 'POST',
          body: JSON.stringify({ token }),
        });
        const raw = await res.json().catch(() => ({}));
        if (!res.ok) {
          const detail =
            raw?.errors?.token?.[0] || raw?.detail || raw?.token?.[0] ||
            'Could not confirm the new email.';
          if (!cancelled) setEmailError(detail);
          return;
        }
        if (cancelled) return;
        setEmailSuccess('Email updated successfully.');
        const data = raw?.data ?? raw;
        if (data?.email) setProfile((p) => (p ? { ...p, email: data.email } : p));
        refetchProfile().catch(() => {});
        router.replace('/profile');
      } catch {
        if (!cancelled) setEmailError('Network error confirming the new email.');
      } finally {
        if (!cancelled) setEmailSaving(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveProfile = async () => {
    setIsSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await apiFetch('/api/v1/user/me/', {
        method: 'PATCH',
        body: JSON.stringify({
          first_name: form.first_name,
          last_name: form.last_name,
          contact_no: form.contact_no,
          address: form.address,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.detail ?? data?.message ?? 'Failed to save profile.');
        return;
      }
      const raw = await res.json();
      setProfile(raw.data ?? raw);
      setSuccessMsg('Profile updated successfully.');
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
      const res = await apiFetch('/api/v1/user/me/', { method: 'PATCH', body: formData });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.detail ?? data?.avatar?.[0] ?? 'Failed to upload avatar.');
        return;
      }
      const raw = await res.json();
      setProfile(raw.data ?? raw);
      setSuccessMsg('Profile picture updated.');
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
      const res = await apiFetch('/api/v1/user/me/', {
        method: 'PATCH',
        body: JSON.stringify({ password1: pw.password1 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.detail ?? data?.password1?.[0] ?? 'Could not update the password.');
      setPwSuccess('Password updated successfully.');
      setPw({ password1: '', confirm: '' });
    } catch (e: any) {
      setPwError(e.message);
    } finally {
      setPwSaving(false);
    }
  };

  const handleEmailChangeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setEmailSuccess('');
    if (!emailForm.new_email.trim()) {
      setEmailError('Enter the new email address.');
      return;
    }
    setEmailSaving(true);
    try {
      const res = await apiFetch('/api/v1/user/email-change-request/', {
        method: 'POST',
        body: JSON.stringify({
          new_email: emailForm.new_email.trim(),
          ...(emailForm.current_password ? { current_password: emailForm.current_password } : {}),
        }),
      });
      const raw = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail =
          raw?.errors?.new_email?.[0] || raw?.errors?.current_password?.[0] ||
          raw?.new_email?.[0] || raw?.detail || 'Could not start the email change.';
        throw new Error(detail);
      }
      setEmailSuccess(
        `Confirmation link sent to ${emailForm.new_email.trim()}. Open it to finish the change.`,
      );
      setEmailForm({ new_email: '', current_password: '' });
    } catch (e: any) {
      setEmailError(e.message);
    } finally {
      setEmailSaving(false);
    }
  };

  const initials = (profile?.first_name?.charAt(0) || profile?.email?.charAt(0) || 'U').toUpperCase();

  if (loadingPage) {
    return (
      <div className="mx-auto max-w-4xl px-3 py-6 sm:px-6">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-gray-200" />
        <div className="mt-4 h-72 animate-pulse rounded-2xl bg-white" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 px-3 py-5 sm:px-6 sm:py-6">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold text-[#513012] sm:text-2xl">
          <User className="h-5 w-5" /> My Profile
        </h2>
        <p className="mt-0.5 text-xs text-gray-500 sm:text-sm">
          {currentUser?.role ? `${currentUser.role} · ` : ''}Update your details, photo and password.
        </p>
      </div>

      {error && <Alert type="error" msg={error} />}
      {successMsg && <Alert type="success" msg={successMsg} />}

      <Link
        href="/profile/attendance"
        className="flex items-center gap-3 rounded-xl border border-[#513012]/10 bg-white p-3.5 shadow-sm transition hover:bg-[#513012]/[0.03] sm:p-4"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <Clock3 className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-[#513012]">My attendance</span>
          <span className="block text-xs text-gray-500">
            Clock in and out, see your shift history and this month&apos;s summary.
          </span>
        </span>
        <span className="text-lg text-gray-300">›</span>
      </Link>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm sm:text-base">Personal information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4 border-b border-gray-100 pb-4">
            <div className="relative group">
              {profile?.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar}
                  alt="Profile"
                  className="h-16 w-16 rounded-full border-2 border-gray-200 object-cover sm:h-20 sm:w-20"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-gray-200 bg-gradient-to-br from-[#513012] to-[#513012]/70 text-xl font-bold text-white sm:h-20 sm:w-20 sm:text-2xl">
                  {initials}
                </div>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                aria-label="Change profile picture"
                className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
              >
                {uploadingAvatar
                  ? <Loader2 className="h-5 w-5 animate-spin text-white" />
                  : <Camera className="h-5 w-5 text-white" />}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
                disabled={uploadingAvatar}
              />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700">Profile picture</p>
              <p className="text-xs text-gray-400">Tap the photo to upload a new one</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>First name <span className="text-red-500">*</span></Label>
              <Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Last name</Label>
              <Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Phone number</Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                className="pl-9"
                value={form.contact_no}
                placeholder="+977 98XXXXXXXX"
                onChange={(e) => setForm({ ...form, contact_no: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Address</Label>
            <div className="relative">
              <MapPin className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
              <Textarea
                className="resize-none pl-9"
                rows={3}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </div>

          <Button onClick={handleSaveProfile} disabled={isSaving} className="w-full sm:w-auto">
            {isSaving
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…</>
              : <><Save className="mr-2 h-4 w-4" /> Save profile</>}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
            <Mail className="h-4 w-4" /> Login email
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-gray-500 sm:text-sm">
            Current: <strong className="text-gray-700">{profile?.email}</strong>
          </p>
          <p className="flex items-start gap-1.5 text-[11px] text-gray-400">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            For your security we email a confirmation link to the new address. Your login email only
            changes after you open it.
          </p>
          {emailError && <Alert type="error" msg={emailError} />}
          {emailSuccess && <Alert type="success" msg={emailSuccess} />}
          <form onSubmit={handleEmailChangeRequest} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>New email</Label>
              <Input
                type="email"
                value={emailForm.new_email}
                placeholder="you@example.com"
                onChange={(e) => setEmailForm({ ...emailForm, new_email: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Current password</Label>
              <Input
                type="password"
                value={emailForm.current_password}
                placeholder="Required to confirm"
                onChange={(e) => setEmailForm({ ...emailForm, current_password: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="outline" disabled={emailSaving}>
                {emailSaving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending…</> : 'Send confirmation link'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
            <Lock className="h-4 w-4" /> Change password
          </CardTitle>
        </CardHeader>
        <CardContent>
          {pwSuccess && <div className="mb-3"><Alert type="success" msg={pwSuccess} /></div>}
          {pwError && <div className="mb-3"><Alert type="error" msg={pwError} /></div>}
          <form onSubmit={handlePasswordSave} className="space-y-3">
            <div className="space-y-1.5">
              <Label>New password <span className="text-red-500">*</span></Label>
              <Input
                type="password"
                required
                value={pw.password1}
                placeholder="Min 8 characters"
                onChange={(e) => setPw({ ...pw, password1: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Confirm password <span className="text-red-500">*</span></Label>
              <Input
                type="password"
                required
                value={pw.confirm}
                placeholder="Repeat new password"
                onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
              />
              {pw.confirm && pw.confirm !== pw.password1 && (
                <p className="mt-1 flex items-center gap-1 text-xs text-red-500">
                  <AlertCircle className="h-3 w-3" /> Passwords do not match
                </p>
              )}
              {pw.confirm && pw.confirm === pw.password1 && pw.password1.length >= 8 && (
                <p className="mt-1 flex items-center gap-1 text-xs text-green-600">
                  <CheckCircle2 className="h-3 w-3" /> Passwords match
                </p>
              )}
            </div>
            <Button
              type="submit"
              disabled={pwSaving || pw.password1 !== pw.confirm || pw.password1.length < 8}
              className="w-full sm:w-auto"
            >
              {pwSaving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating…</> : 'Update password'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="pb-2">
        <Button variant="outline" onClick={() => logout()}>Log out</Button>
      </div>
    </div>
  );
}
