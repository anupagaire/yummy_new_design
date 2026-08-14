'use client';

import { ReactNode, useState } from 'react';
import SuperAdminSidebar from '@/components/super-admin/SuperAdminSidebar';
import DashboardHeader from '@/components/layout/DashboardHeader';
import NotificationToastContainer from '@/components/restaurant-admin/NotificationToastContainer';

export default function SuperAdminLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

 
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <meta name="robots" content="noindex, nofollow" />
      <SuperAdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Super Admin Dashboard" onMenuClick={() => setSidebarOpen(true)} />

        <main className="flex-1 overflow-auto p-4 md:p-6 bg-gray-50">
          {children}
        </main>
      </div>
      <NotificationToastContainer />
    </div>
  );
}