'use client';

import { usePathname } from 'next/navigation';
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
    // Auth-gated account area: it renders its own sidebar (app/profile/layout.tsx).
    pathname === '/profile' ||
    pathname.startsWith('/profile/') ||
    // Shared notification center — renders the workspace chrome itself.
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
            </NotificationSoundProvider>
          </NotificationProvider>
        </RealtimeProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}