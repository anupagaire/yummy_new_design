'use client';

import { usePathname } from 'next/navigation';
import { Toaster as HotToaster } from 'react-hot-toast';
import { Toaster as SonnerToaster } from 'sonner';
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { RealtimeProvider } from '@/components/restaurant-admin/RealtimeProvider';
import { NotificationProvider } from '@/context/NotificationContext';
import { NotificationSoundProvider } from '@/context/NotificationSoundContext';
import NotificationToastContainer from '@/components/restaurant-admin/NotificationToastContainer';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yummynepal.com';
const schemaData = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "Best Restaurants in Nepal",
  "url": siteUrl,
  "description": "Discover, compare menus, rate restaurants and order food online in Nepal.",
  "potentialAction": {
    "@type": "SearchAction",
    "target": `${siteUrl}/restaurants?q={search_term_string}`,
    "query-input": "required name=search_term_string"
  }
};

export default function ClientLayout({
  children,
  navbarProps,
  footerData,
}: {
  children: React.ReactNode;
  navbarProps: any;
  footerData: any;
}) {
  const pathname = usePathname();

  // Enterprise custom domains are rewritten to /enterprise/* by the middleware
  // and render their own shell (EnterpriseNavbar/Footer in enterprise/layout.tsx),
  // so the main-site chrome is skipped here entirely.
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

  const isHomePage = pathname === '/';

  return (
    <ThemeProvider>
      <AuthProvider>
        <RealtimeProvider>
          <NotificationProvider>
            <NotificationSoundProvider>
              <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
              />
              {!shouldHideNavbar && <Navbar {...navbarProps} darkBg={isHomePage} />}
              {children}
              {!shouldHideFooter && <Footer data={footerData} />}
              <NotificationToastContainer />
              {/* Both toast libraries are used by feature pages (react-hot-toast in the
                  inventory + staffs screens, sonner in the menu builder). Without a
                  mounted <Toaster/> every toast.* call is a silent no-op, which made
                  failed saves look like the buttons did nothing. */}
              <HotToaster position="top-right" />
              <SonnerToaster position="top-right" richColors />
            </NotificationSoundProvider>
          </NotificationProvider>
        </RealtimeProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}