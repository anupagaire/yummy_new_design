'use client';

import { usePathname } from 'next/navigation';
import { UserProvider } from '@/context/UserContext';
import CustomerSidebar from '@/components/customer/CustomerSidebar';
import CustomerHeader from '@/components/customer/CustomerHeader';
import { RealtimeProvider } from '@/components/restaurant-admin/RealtimeProvider';
import { NotificationProvider } from '@/context/NotificationContext';
import NotificationToastContainer from '@/components/restaurant-admin/NotificationToastContainer';

const PAGE_TITLES: { href: string; title: string }[] = [
  { href: '/customer/orders',      title: 'My Orders' },
  { href: '/customer/profile',     title: 'Profile' },
  { href: '/customer/menu-review', title: 'Menu Review' },
  { href: '/',                     title: 'Restaurant Menu' }, 
];

function getPageTitle(pathname: string): string {
  const match = PAGE_TITLES.find(
    (p) => pathname === p.href || (p.href !== '/' && pathname.startsWith(p.href)),
  );
  return match?.title ?? 'My Account';
}

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <UserProvider>
      <RealtimeProvider>
        <NotificationProvider>
          <LayoutInner>{children}</LayoutInner>
          <NotificationToastContainer />
        </NotificationProvider>
      </RealtimeProvider>
    </UserProvider>
  );
}

// Separate inner component so CustomerSidebar/CustomerHeader can use useUser() inside the provider
function LayoutInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const title = getPageTitle(pathname);

  return (
    <div className="min-h-screen flex flex-col md:flex-row" style={{ background: '#faf8f5' }}>
      <meta name="robots" content="noindex, nofollow" />
      <CustomerSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <CustomerHeader title={title} />
        <main className="flex-1 p-4 md:p-10 pb-24 md:pb-10 w-full">
          <div className="max-w-2xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}