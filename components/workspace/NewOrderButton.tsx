'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';

import StaffOrderModal from '@/components/restaurant-admin/StaffOrderModal';
import { useAuth } from '@/context/AuthContext';

/**
 * "New order" for the operational boards.
 *
 * The billing counter and the floor both need to take a walk-in order without
 * going through the admin panel: the counter is often the only screen that is
 * open, and a waiter takes the guest's order at the table. Same dialog the admin
 * board uses, so there is one implementation — but `showPrices` follows the
 * caller: a dedicated waiter may only send *menu* items (the server prices them)
 * and never sees a price, which is exactly what the API allows them.
 */
export default function NewOrderButton({
  onCreated,
  label = 'New order',
}: {
  onCreated?: (orderId: number) => void;
  label?: string;
}) {
  const { canSeePrices } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-primary/90"
      >
        <Plus className="h-3.5 w-3.5" />
        {label}
      </button>

      <StaffOrderModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onOrderCreated={(orderId) => {
          onCreated?.(orderId);
        }}
        showPrices={canSeePrices}
      />
    </>
  );
}
