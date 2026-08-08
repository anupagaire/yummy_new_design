'use client';

import { ReactNode, useState } from 'react';
import AdminSidebar from '@/components/restaurant-admin/AdminSidebar';
import TopHeader from '@/components/restaurant-admin/TopHeader';
<<<<<<< HEAD
import { NotificationProvider } from '@/context/NotificationContext';
import NotificationToastContainer from '@/components/restaurant-admin/NotificationToastContainer';
=======
import { RealtimeProvider } from '@/components/restaurant-admin/RealtimeProvider';
>>>>>>> a0a88cf8c453941e4655922f70c1c42f6fd187db

export default function RestaurantAdminLayout({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
<<<<<<< HEAD
    <NotificationProvider>
      <div className="flex h-screen bg-gray-50 overflow-hidden">
        <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
=======
    <RealtimeProvider>
      <meta name="robots" content="noindex, nofollow" />
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <AdminSidebar 
        isOpen={sidebarOpen} 
        onClose={() => setSidebarOpen(false)} 
      />
>>>>>>> a0a88cf8c453941e4655922f70c1c42f6fd187db

        <div className="flex-1 flex flex-col overflow-hidden">
          <TopHeader title="Venue Admin Dashboard" onMenuClick={() => setSidebarOpen(true)} />

          <main className="flex-1 overflow-auto p-4 md:p-6 bg-gray-50">
            {children}
          </main>
        </div>
      </div>
<<<<<<< HEAD

      {/* renders on top of everything, regardless of dropdown state */}
      <NotificationToastContainer />
    </NotificationProvider>
=======
    </div>
    </RealtimeProvider>
>>>>>>> a0a88cf8c453941e4655922f70c1c42f6fd187db
  );
}