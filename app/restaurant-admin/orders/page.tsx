import OrdersBoard from '@/components/orders/OrdersBoard';

/**
 * Admin order board.
 *
 * The table itself lives in `components/orders/OrdersBoard` because the staff
 * workspace renders the exact same board at `/staff` — only the chrome differs.
 */
export default function AdminOrdersPage() {
  return <OrdersBoard />;
}
