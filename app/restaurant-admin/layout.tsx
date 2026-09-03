'use client';

import { ReactNode, useState } from 'react';
import AdminSidebar from '@/components/restaurant-admin/AdminSidebar';
import TopHeader from '@/components/restaurant-admin/TopHeader';

export default function RestaurantAdminLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Realtime/notification providers live once at the root (ClientLayout);
  // wrapping again here duplicated every notification API call and state.
  return (
    <div className="flex h-dvh bg-gray-50 overflow-hidden">
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <TopHeader title="Venue Admin Dashboard" onMenuClick={() => setSidebarOpen(true)} />

        <main className="flex-1 overflow-auto p-3 md:p-6 bg-gray-50">
          {children}
        </main>
      </div>
    </div>
  );
}
