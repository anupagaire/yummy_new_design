'use client';

import { usePathname } from 'next/navigation';
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { AuthProvider } from "@/context/AuthContext";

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
const isPublicMenuPage = /^\/menu\/[^/]+$/.test(pathname);
  const shouldHideNavbar = 
    pathname.startsWith('/restaurant-admin') ||
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/customer') ||
    isPublicMenuPage ||
    // Hide only on individual restaurant pages (slug), but show on /restaurants list
    /^\/restaurants\/[^/]+$/.test(pathname) ||
    /^\/restaurants\/[^/]+\/.*$/.test(pathname);

  const shouldHideFooter = 
    pathname.startsWith('/restaurant-admin') ||
    pathname.startsWith('/super-admin') ||
    pathname.startsWith('/customer')||
    isPublicMenuPage;

  const isHomePage = pathname === '/';

  return (
    <AuthProvider>
      {!shouldHideNavbar && <Navbar {...navbarProps} darkBg={isHomePage} />}
      {children}
      {!shouldHideFooter && <Footer data={footerData} />}
    </AuthProvider>
  );
}