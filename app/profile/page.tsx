'use client';

import { Suspense } from 'react';
import Link from 'next/link';

import ProfileView from '@/components/profile/ProfileView';

export default function ProfilePage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-primary/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <Link href="/" className="text-sm font-bold text-primary hover:opacity-80">
            ← Back
          </Link>
          <span className="text-xs font-semibold text-primary/50">Account settings</span>
        </div>
      </header>
      <Suspense fallback={<div className="mx-auto max-w-4xl px-3 py-6"><div className="h-72 animate-pulse rounded-2xl bg-white" /></div>}>
        <ProfileView />
      </Suspense>
    </div>
  );
}
