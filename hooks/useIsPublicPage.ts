// hooks/useIsPublicPage.ts
'use client';

import { usePathname } from 'next/navigation';

const PUBLIC_PATHS = [
  '/',
  '/about',
  '/pricing',
  '/contact',
  '/login',
  '/register',
  '/search',
  '/user-register',
  '/faq',
  '/track-order',
];

export function useIsPublicPage() {
  const pathname = usePathname();
  
  // Check if current path matches any public path
  // Also handle dynamic routes like /track-order/123
  return PUBLIC_PATHS.some(path => {
    if (path === '/') return pathname === '/';
    if (path === '/track-order') return pathname.startsWith('/track-order');
    return pathname === path || pathname.startsWith(path + '/');
  });
}