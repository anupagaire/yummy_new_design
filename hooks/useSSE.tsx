import { useEffect, useState } from 'react';

interface OrderEvent {
  id: number;
  restaurant_id: number;
  restaurant_name: string;
  table_number: number | null;
  room_number: string | null;
  venue_type: 'restaurant' | 'hotel';
  location_type: 'table' | 'room';
  status: string;
  
}

export const useSSE = (restaurantId: number) => {
  const [orders, setOrders] = useState<OrderEvent[]>([]);

  useEffect(() => {
    if (!restaurantId) return;

    const eventSource = new EventSource(
      `${process.env.NEXT_PUBLIC_API_URL}/api/v1/sse/orders/?restaurant=${restaurantId}`
    );

    eventSource.addEventListener('order_created', (event) => {
      try {
        const order = JSON.parse(event.data);
        setOrders(prev => [order, ...prev]);
        
        // Kitchen display label
        const locationDisplay = order.location_type === 'room' 
          ? `Room ${order.room_number}` 
          : `Table ${order.table_number}`;
        
        console.log(`🆕 New order from ${locationDisplay}`);
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    });

    eventSource.addEventListener('order_updated', (event) => {
      try {
        const order = JSON.parse(event.data);
        setOrders(prev => prev.map(o => o.id === order.id ? order : o));
      } catch (e) {
        console.error('SSE parse error:', e);
      }
    });

    return () => eventSource.close();
  }, [restaurantId]);

  return orders;
};