'use client';
import { useCallback, useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
LayoutDashboard,
Users,
LogOut,
Settings,
Contact,
ClipboardList,
CreditCard,
Globe,
FileText,
Tag,
ShieldCheck,
X,
ChevronDown,
ChevronRight,
Activity,
Gauge,
LifeBuoy,
Store,
} from 'lucide-react';

import { apiFetch } from '@/lib/api';

const menuSections = [
{
title: 'Main',
items: [
{ title: 'Dashboard', href: '/super-admin', icon: LayoutDashboard },
{ title: 'Users', href: '/super-admin/users', icon: Users },
{ title: 'Applications', href: '/super-admin/restaurant-applications', icon: ClipboardList, badgeKey: 'applications' },
{ title: 'Restaurants', href: '/super-admin/restaurants', icon: Store },
],
},
{
title: 'Subscriptions',
items: [
{ title: 'Subscriptions', href: '/super-admin/payments', icon: CreditCard, badgeKey: 'payments' },
{ title: 'Subscriptions Info', href: '/super-admin/subscription-info', icon: CreditCard },
{ title: 'Limit Hits', href: '/super-admin/limit-hits', icon: Gauge },

{ title: 'Invoices', href: '/super-admin/subscriptions/invoices', icon: FileText },
{ title: 'Plans', href: '/super-admin/subscriptions/plans', icon: CreditCard },
{ title: 'Promo Codes', href: '/super-admin/subscriptions/promo', icon: Tag },
],
},
{
title: 'Website',
items: [
{ title: 'Custom Domains', href: '/super-admin/custom-domains', icon: Globe, badgeKey: 'customDomains' },
{ title: 'Website Content', href: '/super-admin/website-content', icon: Globe },
{ title: 'Contact', href: '/super-admin/contact', icon: Contact, badgeKey: 'contact' },
],
},
{
title: 'Support',
items: [
{ title: 'Support Queue', href: '/super-admin/support', icon: LifeBuoy, badgeKey: 'supportOpen' },
],
},
{
title: 'System',
items: [
  { title: 'Advertisement', href: '/super-admin/advertisements', icon: Settings },
  { title: 'Roles & Permissions', href: '/super-admin/roles', icon: ShieldCheck },

{ title: 'System Monitor', href: '/super-admin/monitoring', icon: Activity },
{ title: 'Settings', href: '/super-admin/settings', icon: Settings },
],
},
];

interface SuperAdminSidebarProps {
isOpen: boolean;
onClose: () => void;
}

export default function SuperAdminSidebar({
isOpen,
onClose,
}: SuperAdminSidebarProps) {
const pathname = usePathname();

const [openSections, setOpenSections] = useState({
Main: true,
Subscriptions: false,
Website: false,
Support: false,
System: false,
});

// Badge counts for pending items
const [badges, setBadges] = useState<Record<string, number>>({});  useEffect(() => {
    const fetchBadges = async () => {
      try {
        const [appsRes, paymentsRes, contactRes, domainsRes, supportRes] = await Promise.all([
          apiFetch('/api/v1/admin/register-restaurant/?status=pending&page_size=1').then(r => r.ok ? r.json() : null),
          apiFetch('/api/v1/subscription/payments/?status=pending&page_size=1').then(r => r.ok ? r.json() : null),
          apiFetch('/api/v1/admin/contact/?status=pending&page_size=1').then(r => r.ok ? r.json() : null),
          // NOTE: domains can't use page_size=1 — pending count requires client-side filtering
          apiFetch('/api/v1/admin/restaurant-domain/?page_size=50').then(r => r.ok ? r.json() : null),
          apiFetch('/api/v1/support/tickets/?status=open&page_size=1').then(r => r.ok ? r.json() : null),
        ]);

        const newBadges: Record<string, number> = {};

        if (appsRes?.count) newBadges.applications = appsRes.count;
        if (paymentsRes?.count) newBadges.payments = paymentsRes.count;
        if (contactRes?.count) newBadges.contact = contactRes.count;
        if (supportRes?.count) newBadges.supportOpen = supportRes.count;

        if (domainsRes?.results) {
          const pendingDomains = domainsRes.results.filter(
            (r: any) => r.custom_domain && !r.custom_domain_verified
          ).length;
          if (pendingDomains > 0) newBadges.customDomains = pendingDomains;
        }

        setBadges(newBadges);
      } catch {
        // Silently ignore — badges just won't show
      }
    };

    fetchBadges();

    // Re-fetch badges when payment actions occur on other pages
    const handler = () => fetchBadges();
    window.addEventListener('payments-updated', handler);
    return () => window.removeEventListener('payments-updated', handler);
  }, [pathname]);

// Stable so the memoized nav below is not invalidated by a fresh function
// identity on every render.
const toggleSection = useCallback((section: keyof typeof openSections) => {
setOpenSections((prev) => ({
...prev,
[section]: !prev[section],
}));
}, []);

const isActive = useCallback((href: string) => {
if (href === '/super-admin') {
return pathname === '/super-admin';
}
return pathname.startsWith(href);
}, [pathname]);

const handleLogout = () => {
localStorage.clear();
sessionStorage.clear();


document.cookie = 'access_token=; path=/; max-age=0';
document.cookie = 'refresh_token=; path=/; max-age=0';
document.cookie = 'role=; path=/; max-age=0';

window.location.href = '/login';


};

// The sections/chevrons/badge pills are rebuilt on every fold toggle and every
// badge refresh; memoize them so an unrelated re-render does not re-walk the nav.
const navSections = useMemo(
() =>
menuSections.map((section) => (
          <div
            key={section.title}
            className="border border-primary/10 rounded-xl overflow-hidden"
          >
            <button
              onClick={() =>
                toggleSection(section.title as keyof typeof openSections)
              }
              className="w-full flex items-center justify-between px-4 py-3 bg-primary/5 hover:bg-primary/10 transition-colors"
            >
              <span className="text-sm font-semibold text-primary">
                {section.title}
              </span>

              {openSections[
                section.title as keyof typeof openSections
              ] ? (
                <ChevronDown className="w-4 h-4 text-primary" />
              ) : (
                <ChevronRight className="w-4 h-4 text-primary" />
              )}
            </button>

            {openSections[
              section.title as keyof typeof openSections
            ] && (
              <ul className="p-2 space-y-1">
                {section.items.map((item) => {
                  const active = isActive(item.href);
                  const badgeCount = 'badgeKey' in item ? badges[item.badgeKey as string] : undefined;

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className={`
                          flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all
                          ${
                            active
                              ? 'bg-primary text-white'
                              : 'text-gray-700 hover:bg-primary/5 hover:text-primary'
                          }
                        `}
                      >
                        <item.icon className="w-5 h-5" />
                        <span className="flex-1">{item.title}</span>
                        {badgeCount && badgeCount > 0 && (
                          <span className="bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                            {badgeCount > 99 ? '99+' : badgeCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )),
[openSections, badges, onClose, toggleSection, isActive],
);

return (
<>
{isOpen && ( <div        className="fixed inset-0 bg-primary/60 z-40 lg:hidden"
       onClick={onClose}
     />
)}

  <div
    className={`
      fixed lg:static inset-y-0 left-0 z-50
      w-[280px] md:w-72
      bg-white border-r border-primary/10
      flex flex-col overflow-y-auto
      transition-transform duration-300 ease-in-out
      ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
    `}
  >
    {/* Header */}
    <div className="p-6 border-b border-primary/10 flex items-center justify-between">
      <div className="flex items-center gap-3">
        {/* Logo links to the public main website */}
        <Link
          href={process.env.NEXT_PUBLIC_SITE_URL || '/'}
          target="_blank"
          rel="noopener noreferrer"
          className="w-36 h-10 flex items-center justify-center shrink-0"
          title="Go to main website"
        >
          <Image
            src="/logo.png"
            alt="Yummy Nepal"
            width={567}
            height={208}
            className="w-full h-full object-contain"
          />
        </Link>
      </div>

      <button
        onClick={onClose}
        className="lg:hidden p-2 text-primary hover:bg-primary/10 rounded-lg"
      >
        <X className="w-6 h-6" />
      </button>
    </div>

    {/* Menu */}
    <nav className="flex-1 p-4 overflow-y-auto">
      <div className="space-y-3">
        {navSections}
      </div>
    </nav>

    {/* Logout */}
    <div className="p-4 border-t border-primary/10 mt-auto">
      <button
        onClick={handleLogout}
        className="flex items-center gap-3 px-4 py-3.5 w-full text-red-600 hover:bg-red-50 rounded-xl text-sm font-medium transition-colors"
      >
        <LogOut className="w-5 h-5" />
        Logout
      </button>
    </div>
  </div>
</>


);
}
