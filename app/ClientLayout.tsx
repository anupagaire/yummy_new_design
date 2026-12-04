'use client';

import { usePathname } from 'next/navigation';
import { Toaster as HotToaster } from 'react-hot-toast';
import { Toaster as SonnerToaster } from 'sonner';
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { RealtimeProvider } from '@/components/restaurant-admin/RealtimeProvider';
import { NotificationProvider } from '@/context/NotificationContext';
import { NotificationSoundProvider } from '@/context/NotificationSoundContext';
import NotificationToastContainer from '@/components/restaurant-admin/NotificationToastContainer';

export default function ClientLayout({
  children,
  navbar,
  footer,
}: {
  children: React.ReactNode;
  /** Server-rendered site chrome, streamed in via Suspense from the root layout. */
  navbar: React.ReactNode;
  footer: React.ReactNode;
}) {
  const pathname = usePathname();
  const isEnterprisePage = pathname.startsWith('/enterprise');
  if (isEnterprisePage) return <>{children}</>;

  const isPublicMenuPage = /^\/menu\/[^/]+$/.test(pathname);
  const shouldHideNavbar = 
    pathname.startsWith('/restaurant-admin') ||
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/kitchen') ||
    pathname.startsWith('/waiter') ||
    pathname.startsWith('/billing') ||
    pathname.startsWith('/customer') ||
    pathname === '/profile' ||
    pathname.startsWith('/profile/') ||
    pathname === '/notifications' ||
    isPublicMenuPage ||
    // Hide only on individual restaurant pages (slug), but show on /restaurants list
    /^\/restaurants\/[^/]+$/.test(pathname) ||
    /^\/restaurants\/[^/]+\/.*$/.test(pathname);

  const shouldHideFooter = 
    pathname.startsWith('/restaurant-admin') ||
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/kitchen') ||
    pathname.startsWith('/waiter') ||
    pathname.startsWith('/billing') ||
    pathname.startsWith('/customer')||
    // Account area is full-height app chrome — no site footer below it.
    pathname === '/profile' ||
    pathname.startsWith('/profile/') ||
    pathname === '/notifications' ||
    isPublicMenuPage;

  return (
    <ThemeProvider>
      <AuthProvider>
        <RealtimeProvider>
          <NotificationProvider>
            <NotificationSoundProvider>
              {!shouldHideNavbar && navbar}
              {children}
              {!shouldHideFooter && footer}
              <NotificationToastContainer />
        
              <HotToaster position="top-right" />
              <SonnerToaster position="top-right" richColors />
            </NotificationSoundProvider>
          </NotificationProvider>
        </RealtimeProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}