'use client';

/**
 * "New order" dialog. The whole click-driven flow now lives in `OrderBuilder`
 * (table cards -> category rail + items -> variant/custom-price sheet -> cart);
 * this file only supplies the dialog shell so both the admin board and the
 * staff/billing boards keep one entry point.
 *
 * `showPrices` follows the caller: a dedicated waiter may only send *menu*
 * items (the server prices them) and never sees a price or a custom price,
 * which is exactly what the API allows them.
 */

import Modal from '@/components/ui/Modal';
import OrderBuilder from '@/components/orders/order-builder/OrderBuilder';

interface StaffOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: (orderId: number) => void;
  showPrices?: boolean;
}

export default function StaffOrderModal({
  isOpen,
  onClose,
  onOrderCreated,
  showPrices = true,
}: StaffOrderModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="staff-order-title"
      className="flex flex-col overflow-hidden rounded-2xl bg-white dark:bg-card"
      style={{
        boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
        width: '100%',
        maxWidth: 1100,
        height: '90vh',
      }}
    >
      <OrderBuilder
        isOpen={isOpen}
        onClose={onClose}
        onOrderCreated={onOrderCreated}
        showPrices={showPrices}
      />
    </Modal>
  );
}
