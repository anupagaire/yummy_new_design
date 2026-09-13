'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { workspaceHome } from '@/lib/roles';

/**
 * Client-side companion to the edge middleware: keeps a signed-in user out of
 * a workspace that is not theirs. The backend is still the enforcement point —
 * this only prevents a confusing empty screen.
 */
export default function RoleGuard({
  allow,
  children,
}: {
  allow: string[];
  children: ReactNode;
}) {
  const { currentUser, isLoading, isAuthenticated } = useAuth();
  const router = useRouter();
  const role = currentUser?.role?.toLowerCase();
  const allowKey = allow.join(',');

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated || !role) {
      router.replace('/login');
      return;
    }
    if (!allowKey.split(',').includes(role)) {
      router.replace(workspaceHome(role));
    }
  }, [isLoading, isAuthenticated, role, allowKey, router]);

  if (isLoading || !isAuthenticated || !role || !allowKey.split(',').includes(role)) {
    return (
      <div className="flex h-dvh items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
          <p className="text-sm text-primary/60">Checking access…</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
