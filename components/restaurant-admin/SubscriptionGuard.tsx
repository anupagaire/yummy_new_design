
'use client';

import { useRouter } from 'next/navigation';
import { useSubscription } from '@/hooks/useSubscription';
import { AlertTriangle, ArrowRight } from 'lucide-react';

import { useAuth } from '@/context/AuthContext';
import { canOpenAdminArea } from '@/lib/roles';

interface Props {
  children: React.ReactNode;
  // If true, shows a blocked UI instead of redirecting
  showBlockedUI?: boolean;
}

export default function SubscriptionGuard({ children, showBlockedUI = true }: Props) {
  const router = useRouter();
  const { currentUser } = useAuth();
  const { isActive, message, loading } = useSubscription();
  // The plan page is an admin page: a staff member (or a covering counter)
  // would only be bounced back to their own board, so they must never be sent
  // there — the blocked screen would otherwise be an unescapable loop.
  const canManagePlan = canOpenAdminArea(currentUser?.role);

 if (loading) {
  return <>{children}</>; 
}

  if (!isActive) {
    if (!showBlockedUI) {
      if (canManagePlan) router.push('/restaurant-admin/subscription');
      return null;
    }

    return (
      <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
        <div
          className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5"
          style={{ background: '#fef2f2' }}
        >
          <AlertTriangle size={28} style={{ color: '#dc2626' }} />
        </div>
        <h2 className="text-xl font-bold mb-2" style={{ color: '#E63946', fontFamily: 'Georgia, serif' }}>
          Subscription Required
        </h2>
        <p className="text-sm text-secondary mb-6 max-w-sm">
          {message ?? 'Your subscription is inactive. Please activate or renew your plan to access this feature.'}
        </p>
        {canManagePlan ? (
          <button
            onClick={() => router.push('/restaurant-admin/subscription')}
            className="flex items-center gap-2 px-6 py-3 rounded-2xl font-bold text-sm"
            style={{ background: '#513012', color: '#fff' }}
          >
            Choose a Plan <ArrowRight size={14} />
          </button>
        ) : (
          <p className="max-w-sm text-xs font-semibold text-secondary">
            Ask the owner or a manager to renew the subscription for this outlet.
          </p>
        )}
      </div>
    );
  }

  return <>{children}</>;
}