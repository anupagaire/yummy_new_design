'use client';

import { ReactNode } from 'react';
import { AuthProvider } from '@/context/AuthContext';
import { RealtimeProvider } from '@/components/restaurant-admin/RealtimeProvider';
import { NotificationProvider } from '@/context/NotificationContext';
import NotificationToastContainer from '@/components/restaurant-admin/NotificationToastContainer';

export default function EnterpriseProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <RealtimeProvider>
        <NotificationProvider>
          {children}
          <NotificationToastContainer />
        </NotificationProvider>
      </RealtimeProvider>
    </AuthProvider>
  );
}
