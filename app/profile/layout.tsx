'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';

import WorkforceLayout from '@/components/workforce/WorkforceLayout';
import { useAuth } from '@/context/AuthContext';
import { isWorkforceRole, type WorkforceRole } from '@/lib/roles';

function titleFor(pathname: string): { title: string; subtitle: string } {
  if (pathname.startsWith('/profile/attendance')) {
    return {
      title: 'My attendance',
      subtitle: 'Clock in and out, and see your shift history.',
    };
  }
  return {
    title: 'My profile',
    subtitle: 'Update your details, photo and password.',
  };
}

/**
 * Chrome for the shared `/profile` routes.
 *
 * Only the workforce roles (kitchen / waiter / billing / staff) render here, and
 * they get the same sidebar their own workspace uses. This used to fall back to
 * `AdminSidebar` for every other role, which put the *admin* menu — content,
 * website, plans and subscription — in front of people who have no business
 * seeing it.
 *
 * Admin-family roles are sent to the admin panel instead: it already owns a
 * profile page and the attendance board, so there is nothing to duplicate here.
 */
export default function ProfileLayout({ children }: { children: ReactNode }) {
  const { currentUser, isLoading, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const role = currentUser?.role?.toLowerCase();
  const isWorkforce = isWorkforceRole(role);
  const isAttendance = pathname.startsWith('/profile/attendance');
  // Where an admin-family role belongs for this same page.
  const adminTarget = isAttendance ? '/restaurant-admin/attendance' : '/restaurant-admin/profile';

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (role === 'customer') {
      router.replace('/customer');
      return;
    }
    if (!isWorkforceRole(role)) router.replace(adminTarget);
  }, [isLoading, isAuthenticated, role, adminTarget, router]);

  if (isLoading || !isAuthenticated || !isWorkforce) {
    return (
      <div className="flex h-dvh items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
      </div>
    );
  }

  const { title, subtitle } = titleFor(pathname);

  return (
    <WorkforceLayout role={role as WorkforceRole} title={title} subtitle={subtitle}>
      {children}
    </WorkforceLayout>
  );
}
