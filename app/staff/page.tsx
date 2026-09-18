import OrdersBoard from '@/components/orders/OrdersBoard';

/**
 * Staff workspace home. The shell (sidebar, header, role guard) comes from
 * `app/staff/layout.tsx`; this renders the shared order board.
 */
export default function StaffOrdersPage() {
  return <OrdersBoard />;
}
