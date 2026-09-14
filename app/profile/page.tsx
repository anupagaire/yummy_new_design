'use client';

import { Suspense } from 'react';

import ProfileView from '@/components/profile/ProfileView';

/**
 * Shared account page for the workforce roles. The chrome (workforce sidebar)
 * is provided by `app/profile/layout.tsx`, so this stays presentation-only.
 * Admin-family roles never render here — the layout redirects them to the admin
 * panel's own profile page.
 */
export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-3 py-6">
          <div className="h-72 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <ProfileView />
    </Suspense>
  );
}
