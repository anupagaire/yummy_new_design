"use client";
import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import {
  Clock, User, RefreshCw, AlertCircle, Calendar,
  Truck, UtensilsCrossed, ChevronDown, ChevronUp, Phone, Mail, FileText, Timer, Star, ShoppingCart, Plus, Printer,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useRealtimeStream } from "@/components/restaurant-admin/RealtimeProvider";
import { useMarkNotificationsRead } from '@/hooks/useMarkNotificationsRead';
import { useRequirePermission } from "@/hooks/usePermission";
import { useAuth } from '@/context/AuthContext';
import SubscriptionGuard from '@/components/restaurant-admin/SubscriptionGuard';
import OrderReviewModal from '@/components/restaurant-admin/OrderReviewModal';
import StaffOrderModal from '@/components/restaurant-admin/StaffOrderModal';
import AddItemModal from '@/components/restaurant-admin/AddItemModal';
import PrintBill from '@/components/restaurant-admin/PrintBill';
import OrderCountdown from '@/components/workspace/OrderCountdown';
import WaiterStatusPanel from '@/components/restaurant-admin/WaiterStatusPanel';
import DispatchBar from '@/components/workspace/DispatchBar';
import OrderTimeline from '@/components/workspace/OrderTimeline';
import { Skeleton } from '@/components/ui/skeleton';
import { VegBadge } from '@/components/menu/menuOptions';
interface OrderItem {
  id: number;
  menu_name: string;
  quantity: number;
  subtotal: string;
  notes?: string;
  display_name?: string;
  custom_name?: string;
  batch_id?: number;
  batch_status?: string;
  batch_status_display?: string;
  // Fallbacks in case the API sends the name under a different field
  name?: string;
  is_veg?: boolean | null;
  menu?: number | { name?: string; is_veg?: boolean | null; photos?: { photo_url?: string; alt?: string | null }[] };
  menu_photo?: string | null;
  photo_url?: string | null;
}

interface BatchItem {
  id: number;
  menu_name: string;
  quantity: number;
  price_at_order: string;
  subtotal: string;
}

interface OrderBatch {
  batch_id: number;
  batch_status: string;
  batch_status_display: string;
  items: BatchItem[];
  subtotal: string;
}

interface Order {
  id: number;
  restaurant: number;
  restaurant_name: string;
  status: string;
  status_display: string;
  total_price: string;
  items: OrderItem[];
  batches?: OrderBatch[];
  table_number: string | number | null;
  room_number: string | null;
  venue_type?: 'restaurant' | 'hotel';
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  notes: string;
  created_on: string;
  updated_on?: string;
  // Kitchen prep time / waiter assignment / billing
  prep_time_minutes?: number | null;
  estimated_ready_at?: string | null;
  ready_at?: string | null;
  seconds_remaining?: number | null;
  server_now?: string | null;
  assigned_waiter?: number | null;
  assigned_waiter_name?: string | null;
  is_billed?: boolean;
  bill_number?: string | null;
}

// An order that gains items is updated, so it should jump to the top of the
// list — sort by the last change, falling back to creation time.
const orderTimestamp = (o: Order) => new Date(o.updated_on ?? o.created_on).getTime();
const sortOrdersDesc = (list: Order[]) =>
  [...list].sort((a, b) => orderTimestamp(b) - orderTimestamp(a));
// Cancelled / auto-closed orders are not revenue.
const countsAsRevenue = (o: Order) => o.status !== 'cancelled' && o.status !== 'abandoned';

// REFRESH_INTERVAL removed — Go SSE handles real-time order updates.
type TabType = "all" | "online" | "table" | "pending";

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string; border: string }> = {
  pending:    { label: "Pending",     bg: "#fef9c3", color: "#854d0e", border: "rgba(133,77,14,0.3)" },
  confirmed:  { label: "Confirmed",   bg: "#dbeafe", color: "#1d4ed8", border: "rgba(29,78,216,0.3)" },
  preparing:  { label: "Preparing",   bg: "#fef3c7", color: "#b45309", border: "rgba(180,83,9,0.3)"  },
  ready:      { label: "Ready",       bg: "#d1fae5", color: "#065f46", border: "rgba(6,95,70,0.3)"   },
  delivered:  { label: "Delivered",   bg: "#f0fdf4", color: "#16a34a", border: "rgba(22,163,74,0.3)" },
  cancelled:  { label: "Cancelled",   bg: "#fee2e2", color: "#991b1b", border: "rgba(153,27,27,0.3)" },
  abandoned:  { label: "Closed",      bg: "#f3f4f6", color: "#6b7280", border: "rgba(107,114,128,0.3)" },
};

// Next valid status transitions
const STATUS_FLOW: Record<string, string[]> = {
  pending:   ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready:     ["delivered"],
  delivered: [],
  cancelled: [],
  abandoned: [],
};

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleString("en-US", {
    month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

async function fetchQRToken(): Promise<string> {
  try {
    const res = await apiFetch("/api/v1/menu-tokens/my_tokens/");
    if (!res.ok) return "";
    const data = await res.json();
    const list: { id: number; is_active: boolean }[] =
      Array.isArray(data) ? data : (data.results ?? []);
    const active = list.find((t) => t.is_active) ?? list[0];
    if (!active) return "";
    const savedUrl = localStorage.getItem(`qr_token_url_${active.id}`);
    if (savedUrl?.includes("token=")) {
      const token = new URL(savedUrl).searchParams.get("token");
      if (token) return token;
    }
    return String(active.id);
  } catch {
    return "";
  }
}

function isOnlineOrder(order: Order): boolean {
  return !order.table_number && !order.room_number;
}

const IMG_BASE = process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_IMAGE_BASE_URL || '';

function resolveImageUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${IMG_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
}

// Name fallback chain — priority: display_name > custom_name > menu_name > menu.name > name > fallback
function getItemName(item: OrderItem): string {
  if (item.display_name) return item.display_name;
  if (item.custom_name) return item.custom_name;
  if (item.menu_name) return item.menu_name;
  if (typeof item.menu === 'object' && item.menu?.name) return item.menu.name;
  if (item.name) return item.name;
  return `Item #${item.id}`;
}

// Veg / non-veg comes from the nested menu summary (option groups live on the
// menu, not on the order item), so fall back to it when present.
function getItemIsVeg(item: OrderItem): boolean | null | undefined {
  if (item.is_veg !== undefined) return item.is_veg;
  if (typeof item.menu === 'object' && item.menu) return item.menu.is_veg ?? null;
  return undefined;
}

function getItemImage(item: OrderItem): string | null {
  const direct = item.menu_photo ?? item.photo_url;
  if (direct) return resolveImageUrl(direct);
  // The API nests the menu's photos under `menu.photos[].photo_url`
  const photos = typeof item.menu === 'object' ? item.menu?.photos : undefined;
  if (Array.isArray(photos) && photos.length > 0 && photos[0].photo_url) {
    return resolveImageUrl(photos[0].photo_url);
  }
  return null;
}

function dedupeOrders(orders: Order[]): Order[] {
  const seen = new Set<number>();
  return orders.filter(o => {
    if (seen.has(o.id)) return false;
    seen.add(o.id);
    return true;
  });
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, bg: "#f3f4f6", color: "#374151", border: "rgba(0,0,0,0.1)" };
  return (
    <span
      className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold"
      style={{ background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}` }}
    >
      {cfg.label}
    </span>
  );
}

function BatchStatusChanger({
  order,
  batch,
  onOrderUpdated,
}: {
  order: Order;
  batch: OrderBatch;
  onOrderUpdated: (updatedOrder: Order) => void;
}) {
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const nextStatuses = STATUS_FLOW[batch.batch_status] ?? [];

  const handleBatchStatusChange = async (newStatus: string) => {
    setUpdating(true);
    setError("");
    try {
      const res = await apiFetch(`/api/v1/admin/orders/${order.id}/`, {
        method: "PATCH",
        body: JSON.stringify({ batch_id: batch.batch_id, status: newStatus }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || errData.error || `Failed (${res.status})`);
      }
      // Re-fetch the full order to get updated batch statuses
      const orderRes = await apiFetch(`/api/v1/admin/orders/${order.id}/`);
      if (orderRes.ok) {
        const updated: Order = await orderRes.json();
        onOrderUpdated(updated);
      }
    } catch (e: any) {
      setError(e.message || "Update failed");
    } finally {
      setUpdating(false);
    }
  };

  if (nextStatuses.length === 0) {
    return (
      <div className="flex items-center gap-2">
        <StatusBadge status={batch.batch_status} />
        <span className="text-xs text-secondary italic">No further actions</span>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap">
        <StatusBadge status={batch.batch_status} />
        <span className="text-gray-300 text-sm">→</span>
        {nextStatuses.map((s) => {
          const cfg = STATUS_CONFIG[s] ?? { label: s, bg: "#513012", color: "#fff", border: "transparent" };
          const isDanger = s === "cancelled";
          return (
            <button
              key={s}
              disabled={updating}
              onClick={(e) => { e.stopPropagation(); handleBatchStatusChange(s); }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
              style={{
                background: isDanger ? "#fee2e2" : cfg.bg,
                color: isDanger ? "#991b1b" : cfg.color,
                border: `1.5px solid ${isDanger ? "rgba(153,27,27,0.4)" : cfg.border}`,
                opacity: updating ? 0.6 : 1,
                cursor: updating ? "not-allowed" : "pointer",
              }}
            >
              {updating ? "..." : `→ ${cfg.label}`}
            </button>
          );
        })}
      </div>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

function StatusChanger({
  order,
  onOrderUpdated,
}: {
  order: Order;
  onOrderUpdated: (updatedOrder: Order) => void;
}) {
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const batches = order.batches ?? [];
  const hasMultipleBatches = batches.length > 1;
  const nextStatuses = STATUS_FLOW[order.status] ?? [];

  // If no batches or single batch: show order-level status changer (backward compat)
  if (!hasMultipleBatches) {
    if (nextStatuses.length === 0) {
      return (
        <div className="mt-3 flex items-center gap-2">
          <StatusBadge status={order.status} />
          <span className="text-xs text-secondary italic">No further actions</span>
        </div>
      );
    }

    const handleStatusChange = async (newStatus: string) => {
      setUpdating(true);
      setError("");
      try {
        const res = await apiFetch(`/api/v1/admin/orders/${order.id}/`, {
          method: "PATCH",
          body: JSON.stringify({ status: newStatus }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.detail || errData.error || `Failed (${res.status})`);
        }
        // Re-fetch full order to get updated batches from backend
        const orderRes = await apiFetch(`/api/v1/admin/orders/${order.id}/`);
        if (orderRes.ok) {
          const updated: Order = await orderRes.json();
          onOrderUpdated(updated);
        }
      } catch (e: any) {
        setError(e.message || "Update failed");
      } finally {
        setUpdating(false);
      }
    };

    return (
      <div className="mt-3">
        <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#b8936a" }}>
          Update Status
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={order.status} />
          <span className="text-gray-300 text-sm">→</span>
          {nextStatuses.map((s) => {
            const cfg = STATUS_CONFIG[s] ?? { label: s, bg: "#513012", color: "#fff", border: "transparent" };
            const isDanger = s === "cancelled";
            return (
              <button
                key={s}
                disabled={updating}
                onClick={(e) => { e.stopPropagation(); handleStatusChange(s); }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
                style={{
                  background: isDanger ? "#fee2e2" : cfg.bg,
                  color: isDanger ? "#991b1b" : cfg.color,
                  border: `1.5px solid ${isDanger ? "rgba(153,27,27,0.4)" : cfg.border}`,
                  opacity: updating ? 0.6 : 1,
                  cursor: updating ? "not-allowed" : "pointer",
                }}
              >
                {updating ? "..." : `→ ${cfg.label}`}
              </button>
            );
          })}
        </div>
        {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
      </div>
    );
  }

  // Multiple batches: show batch-level status changers
  return (
    <div className="mt-3">
      <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "#b8936a" }}>
        Batch Status ({batches.length} batches)
      </p>
      <div className="space-y-2">
        {batches.map((batch) => (
          <div
            key={batch.batch_id}
            className="p-2.5 rounded-xl border"
            style={{ background: "#faf8f5", borderColor: "rgba(184,147,106,0.2)" }}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold" style={{ color: "#513012" }}>
                Batch {batch.batch_id}
              </span>
              <span className="text-xs text-secondary">
                {batch.items.length} item(s) · Rs. {parseFloat(batch.subtotal).toFixed(0)}
              </span>
            </div>
            <div className="flex flex-wrap gap-1 mb-2">
              {batch.items.map((bi) => (
                <span
                  key={bi.id}
                  className="text-[10px] px-1.5 py-0.5 rounded-md"
                  style={{ background: '#e8d5be', color: '#513012' }}
                >
                  {bi.menu_name} ×{bi.quantity}
                </span>
              ))}
            </div>
            <BatchStatusChanger
              order={order}
              batch={batch}
              onOrderUpdated={onOrderUpdated}
            />
          </div>
        ))}
      </div>
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

// LINE ~150 — OrderTypeBadge component:
function OrderTypeBadge({ order }: { order: Order }) {
  if (isOnlineOrder(order)) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold"
        style={{ background: "#f0faf4", color: "#16a34a", border: "1px solid rgba(34,197,94,0.3)" }}
      >
        <Truck size={10} /> Online
      </span>
    );
  }
  
  if (order.venue_type === 'hotel' && order.room_number) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold"
        style={{ background: "#fef3e2", color: "#7c3aed", border: "1px solid rgba(124,58,237,0.25)" }}
      >
        🏨 Room {order.room_number}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold"
      style={{ background: "#fef3e2", color: "#b45309", border: "1px solid rgba(180,83,9,0.25)" }}
    >
      <UtensilsCrossed size={10} /> Table {order.table_number}
    </span>
  );
}

function StatCard({ label, value, sub, accent }: {
  label: string; value: string | number; sub?: string; accent: string;
}) {
  return (
    <div
      className="rounded-2xl p-4 sm:p-5 flex flex-col gap-1"
      style={{ background: "#fff", border: "1px solid rgba(0,0,0,0.07)", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}
    >
      <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: "#9ca3af" }}>{label}</p>
      <p className="text-2xl sm:text-3xl font-bold" style={{ color: accent }}>{value}</p>
      {sub && <p className="text-xs" style={{ color: "#b8936a" }}>{sub}</p>}
    </div>
  );
}

function OrderRow({
  order,
  expanded,
  highlighted,
  onToggle,
  onOrderUpdated,
  onReviewClick,
  onAddItem,
  onPrintBill,
  onSendBill,
  billAlreadySent,
  onWorkflowAction,
  onWorkflowError,
}: {
  order: Order;
  expanded: boolean;
  highlighted: boolean;
  onToggle: (orderId: number) => void;
  onOrderUpdated: (updatedOrder: Order) => void;
  onReviewClick?: (order: Order) => void;
  onAddItem?: (orderId: number) => void;
  onPrintBill?: (orderId: number) => void;
  onSendBill?: (orderId: number) => void;
  billAlreadySent?: boolean;
  onWorkflowAction?: () => void;
  onWorkflowError?: (message: string) => void;
}) {
  const online = isOnlineOrder(order);
  const firstItem = order.items[0];
  const firstImg = firstItem ? getItemImage(firstItem) : null;

  const lines = (order.notes || "").split("\n");
  const addressLine = lines.find((l) => l.toLowerCase().startsWith("delivery address:"));
  const deliveryAddress = addressLine?.replace(/delivery address:\s*/i, "").trim();
  const otherNotes = lines.filter((l) => l !== addressLine).join("\n").trim();

  return (
    <>
      <tr
        id={`order-row-${order.id}`}
        className="hover:bg-gray-50 cursor-pointer transition-colors"
        onClick={() => onToggle(order.id)}
        style={
          highlighted
            ? { boxShadow: "inset 0 0 0 2px #513012", background: "#fffaf0" }
            : undefined
        }
      >
        <td className="py-4 px-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-sm text-secondary">#{order.id}</span>
            <OrderTypeBadge order={order} />
          </div>
        </td>

        <td className="py-4 px-4">
          <div className="flex items-center gap-2">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
              style={{ background: online ? "#f0faf4" : "#fef3e2", color: online ? "#16a34a" : "#b45309" }}
            >
              {online ? <Truck size={13} /> : <UtensilsCrossed size={13} />}
            </div>
            <div>
              <p className="font-semibold text-sm text-gray-800">{order.customer_name || "Guest"}</p>
              {order.customer_phone && (
                <p className="text-xs text-secondary flex items-center gap-1">
                  <Phone size={9} /> {order.customer_phone}
                </p>
              )}
            </div>
          </div>
        </td>

        <td className="py-4 px-4">
  {isOnlineOrder(order) ? (
    <div className="text-sm" style={{ color: "#16a34a" }}>
      <p className="font-medium">🚚 Delivery</p>
      {deliveryAddress && (
        <p className="text-xs text-secondary truncate max-w-40">{deliveryAddress}</p>
      )}
    </div>
  ) : order.venue_type === 'hotel' ? ( // 🆕 Hotel room
    <div
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-bold"
      style={{ background: "#ede9fe", color: "#7c3aed" }}
    >
      🏨 Room {order.room_number}
    </div>
  ) : (
    <div
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-bold"
      style={{ background: "#fef3e2", color: "#b45309" }}
    >
      <UtensilsCrossed size={12} />
      Table {order.table_number}
    </div>
  )}
</td>

        <td className="py-4 px-4">
          <StatusBadge status={order.status} />
          {order.estimated_ready_at &&
            !['ready', 'delivered', 'cancelled'].includes(order.status) && (
              <div className="mt-1">
                <OrderCountdown
                  status={order.status}
                  estimatedReadyAt={order.estimated_ready_at}
                  secondsRemaining={order.seconds_remaining}
                  serverNow={order.server_now}
                  readyAt={order.ready_at}
                />
              </div>
            )}
          {order.assigned_waiter_name && (
            <p className="mt-0.5 text-[11px] text-secondary">
              Waiter: {order.assigned_waiter_name}
            </p>
          )}
        </td>

        <td className="py-4 px-4">
          <div className="flex items-center gap-1.5 text-sm text-secondary">
            <Clock size={12} />
            {formatTime(order.created_on)}
          </div>
        </td>

        <td className="py-4 px-4">
          <div className="flex items-center gap-2.5">
            {firstItem && (
              firstImg ? (
                <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                  <Image src={firstImg} alt={getItemName(firstItem)} fill className="object-cover" sizes="40px" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0" style={{ background: "#f3f4f6" }}>
                  <UtensilsCrossed size={14} className="text-gray-400" />
                </div>
              )
            )}
            <div className="min-w-0">
              <p className="text-sm text-gray-700 font-medium">
                {order.items.length} item{order.items.length !== 1 ? "s" : ""}
              </p>
              {firstItem && (
                <p className="text-xs text-secondary truncate max-w-40">
                  {getItemName(firstItem)}
                  {order.items.length > 1 && ` +${order.items.length - 1} more`}
                </p>
              )}
            </div>
          </div>
        </td>

        <td className="py-4 px-4">
          <div className="flex items-center justify-end gap-3">
            <span className="font-bold text-base" style={{ color: "#513012" }}>
              Rs. {parseFloat(order.total_price || "0").toFixed(0)}
            </span>
            <span className="text-secondary">
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </span>
          </div>
        </td>
      </tr>

      {expanded && (
        <tr style={{ background: online ? "#f8fff9" : "#fffbf5" }}>
          <td colSpan={7} className="px-6 py-5">
            <OrderDetails
              order={order}
              online={online}
              deliveryAddress={deliveryAddress}
              otherNotes={otherNotes}
              onOrderUpdated={onOrderUpdated}
              onReviewClick={onReviewClick}
              onAddItem={onAddItem}
              onPrintBill={onPrintBill}
              onSendBill={onSendBill}
              billAlreadySent={billAlreadySent}
              onWorkflowAction={onWorkflowAction}
              onWorkflowError={onWorkflowError}
            />
          </td>
        </tr>
      )}
    </>
  );
}

// Shared expanded-order content (items with images, totals, status changer, customer info).
// Used by both the desktop table row and the mobile order card.
function OrderDetails({
  order,
  online,
  deliveryAddress,
  otherNotes,
  onOrderUpdated,
  onReviewClick,
  onAddItem,
  onPrintBill,
  onSendBill,
  billAlreadySent,
  onWorkflowAction,
  onWorkflowError,
}: {
  order: Order;
  online: boolean;
  deliveryAddress: string | undefined;
  otherNotes: string;
  onOrderUpdated: (updatedOrder: Order) => void;
  onReviewClick?: (order: Order) => void;
  onAddItem?: (orderId: number) => void;
  onPrintBill?: (orderId: number) => void;
  onSendBill?: (orderId: number) => void;
  billAlreadySent?: boolean;
  onWorkflowAction?: () => void;
  onWorkflowError?: (message: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      {/* Items */}
      <div>
        <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#b8936a" }}>
          Order Items
        </p>
        <div className="space-y-2.5">
          {order.items.map((item) => {
            const img = getItemImage(item);
            return (
              <div key={item.id} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {img ? (
                    <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                      <Image
                        src={img}
                        alt={getItemName(item)}
                        fill
                        className="object-cover"
                        sizes="40px"
                      />
                    </div>
                  ) : (
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: "#513012", color: "#fff" }}
                    >
                      <UtensilsCrossed size={16} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm text-gray-700 font-medium truncate">
                      <VegBadge isVeg={getItemIsVeg(item)} />
                      {getItemName(item)}
                    </p>
                    <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
                  </div>
                </div>
                <span className="text-sm font-semibold shrink-0" style={{ color: "#513012" }}>
                  Rs. {parseFloat(item.subtotal || "0").toFixed(0)}
                </span>
              </div>
            );
          })}
        </div>
        <div
          className="flex justify-between items-center mt-4 pt-3"
          style={{ borderTop: "1px dashed rgba(184,147,106,0.35)" }}
        >
          <span className="text-sm font-bold text-gray-800">Total</span>
          <span className="font-bold text-base" style={{ color: "#513012" }}>
            Rs. {parseFloat(order.total_price || "0").toFixed(0)}
          </span>
        </div>

        <StatusChanger order={order} onOrderUpdated={onOrderUpdated} />

        {/* Hand-off actions shared with the kitchen / waiter / billing boards.
            When the kitchen or the floor is offline, the counter (or the owner)
            accepts with a prep time, dispatches, nudges and assigns waiters from
            here — and every action is written to the order's history below. */}
        {onWorkflowAction && (
          <div className="mt-3">
            <DispatchBar
              order={order as any}
              onDone={onWorkflowAction}
              onError={onWorkflowError ?? (() => {})}
            />
            <OrderTimeline orderId={order.id} />
          </div>
        )}

        {/* Add Item & Print Bill Buttons */}
        <div className="flex gap-2 mt-3">
          {onAddItem && order.status !== 'cancelled' && (order.status !== 'delivered' || !online) && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onAddItem(order.id);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all"
              style={{ background: '#f0faf4', color: '#16a34a', border: '1.5px solid rgba(22,163,74,0.2)' }}
            >
              <Plus size={12} /> Add Item
            </button>
          )}
          {onPrintBill && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPrintBill(order.id);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all"
              style={{ background: '#fef3c7', color: '#b45309', border: '1.5px solid rgba(180,83,9,0.2)' }}
            >
              <Printer size={12} /> Print Bill
            </button>
          )}
          {onSendBill && order.customer_email && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSendBill(order.id);
              }}
              disabled={billAlreadySent}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all"
              style={{
                background: billAlreadySent ? '#f0faf4' : '#eff6ff',
                color: billAlreadySent ? '#065f46' : '#1d4ed8',
                border: `1.5px solid ${billAlreadySent ? 'rgba(34,197,94,0.3)' : 'rgba(29,78,216,0.2)'}`,
                opacity: billAlreadySent ? 0.7 : 1,
                cursor: billAlreadySent ? 'not-allowed' : 'pointer',
              }}
            >
              {billAlreadySent ? '✅ Sent' : '📧 Send Bill'}
            </button>
          )}
        </div>

        {/* Review Button for Delivered Orders — only if there are reviewable menu items */}
        {order.status === 'delivered' && onReviewClick && order.items.some(i => i.menu != null) && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onReviewClick(order);
            }}
            className="mt-3 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all"
            style={{
              background: '#fef3c7',
              color: '#b45309',
              border: '1.5px solid rgba(180,83,9,0.3)',
            }}
          >
            <Star size={14} className="fill-current" />
            Leave Review
          </button>
        )}
      </div>

      <div className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-widest mb-1" style={{ color: "#b8936a" }}>
          {online ? "Delivery Info" : order.venue_type === 'hotel' ? "Room Info" : "Table Info"}
        </p>

        {order.customer_name && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <User size={13} className="shrink-0 text-secondary" />
            {order.customer_name}
          </div>
        )}
        {order.customer_phone && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Phone size={13} className="shrink-0 text-secondary" />
            {order.customer_phone}
          </div>
        )}
        {order.customer_email && (
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Mail size={13} className="shrink-0 text-secondary" />
            {order.customer_email}
          </div>
        )}
        {online && deliveryAddress && (
          <div
            className="flex items-start gap-2 text-sm px-3 py-2 rounded-xl"
            style={{ background: "#f0faf4", color: "#16a34a" }}
          >
            <Truck size={13} className="shrink-0 mt-0.5" />
            <span>{deliveryAddress}</span>
          </div>
        )}
        {!online && order.venue_type === 'hotel' && order.room_number && (
          <div
            className="flex items-center gap-2 text-sm px-3 py-2 rounded-xl font-bold"
            style={{ background: "#ede9fe", color: "#7c3aed" }}
          >
            🏨 Room {order.room_number}
          </div>
        )}

        {!online && order.venue_type !== 'hotel' && (
          <div
            className="flex items-center gap-2 text-sm px-3 py-2 rounded-xl font-bold"
            style={{ background: "#fef3e2", color: "#b45309" }}
          >
            <UtensilsCrossed size={13} />
            Dine-in · Table {order.table_number}
          </div>
        )}
        {otherNotes && (
          <div className="flex items-start gap-2 text-sm text-secondary">
            <FileText size={13} className="shrink-0 mt-0.5 text-secondary" />
            <span className="italic">{otherNotes}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// Mobile (<md) order card — stacked layout instead of a 7-column table
function MobileOrderCard({
  order,
  expanded,
  highlighted,
  onToggle,
  onOrderUpdated,
  onReviewClick,
  onAddItem,
  onPrintBill,
  onSendBill,
  billAlreadySent,
  onWorkflowAction,
  onWorkflowError,
}: {
  order: Order;
  expanded: boolean;
  highlighted: boolean;
  onToggle: (orderId: number) => void;
  onOrderUpdated: (updatedOrder: Order) => void;
  onReviewClick?: (order: Order) => void;
  onAddItem?: (orderId: number) => void;
  onPrintBill?: (orderId: number) => void;
  onSendBill?: (orderId: number) => void;
  billAlreadySent?: boolean;
  onWorkflowAction?: () => void;
  onWorkflowError?: (message: string) => void;
}) {
  const online = isOnlineOrder(order);
  const firstImg = order.items.length > 0 ? getItemImage(order.items[0]) : null;


  const lines = (order.notes || "").split("\n");
  const addressLine = lines.find((l) => l.toLowerCase().startsWith("delivery address:"));
  const deliveryAddress = addressLine?.replace(/delivery address:\s*/i, "").trim();
  const otherNotes = lines.filter((l) => l !== addressLine).join("\n").trim();

  return (
    <div
      id={`order-row-m-${order.id}`}
      onClick={() => onToggle(order.id)}
      className="rounded-2xl bg-white border p-4 cursor-pointer transition-colors"
      style={{
        borderColor: expanded ? "rgba(81,48,18,0.35)" : "rgba(0,0,0,0.07)",
        boxShadow: "0 1px 6px rgba(0,0,0,0.04)",
        ...(highlighted ? { boxShadow: "inset 0 0 0 2px #513012", background: "#fffaf0" } : {}),
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
            style={{ background: online ? "#f0faf4" : "#fef3e2", color: online ? "#16a34a" : "#b45309" }}
          >
            {online ? <Truck size={14} /> : <UtensilsCrossed size={14} />}
          </div>
          <div className="min-w-0">
            <p className="font-mono text-sm text-secondary">#{order.id}</p>
            <p className="text-sm font-semibold text-gray-800 truncate">{order.customer_name || "Guest"}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-bold text-base" style={{ color: "#513012" }}>
            Rs. {parseFloat(order.total_price || "0").toFixed(0)}
          </span>
          <span className="text-secondary">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-2.5 flex-wrap">
        <StatusBadge status={order.status} />
        <OrderTypeBadge order={order} />
      </div>

      <div className="flex items-center justify-between gap-3 mt-2 text-xs text-secondary">
        <span className="flex items-center gap-1 shrink-0">
          <Clock size={11} /> {formatTime(order.created_on)}
        </span>
        <span className="flex items-center gap-2 min-w-0">
          {firstImg && (
            <span className="relative w-8 h-8 rounded-md overflow-hidden bg-gray-100 shrink-0">
              <Image src={firstImg} alt={getItemName(order.items[0])} fill className="object-cover" sizes="32px" />
            </span>
          )}
          <span className="truncate text-right">
            {order.items.length} item{order.items.length !== 1 ? "s" : ""}
            {order.items.length > 0 && ` · ${getItemName(order.items[0])}`}
            {order.items.length > 1 && ` +${order.items.length - 1}`}
          </span>
        </span>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <OrderDetails
            order={order}
            online={online}
            deliveryAddress={deliveryAddress}
            otherNotes={otherNotes}
            onOrderUpdated={onOrderUpdated}
            onReviewClick={onReviewClick}
            onAddItem={onAddItem}
            onPrintBill={onPrintBill}
            onSendBill={onSendBill}
            billAlreadySent={billAlreadySent}
            onWorkflowAction={onWorkflowAction}
            onWorkflowError={onWorkflowError}
          />
        </div>
      )}
    </div>
  );
}

/**
 * The order board, shared by the admin panel (`/restaurant-admin/orders`) and the
 * staff workspace (`/staff`). It lives outside `app/` so both routes can render
 * the exact same table — the chrome around it is what differs.
 */
export default function OrdersBoard() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <OrdersPageContent />
    </Suspense>
  );
}

function OrdersPageContent() {
  const searchParams = useSearchParams();
  const highlightId = searchParams.get("highlight");
  const { isBrandOwner, currentUser } = useAuth();

  const [orders,        setOrders]        = useState<Order[]>([]);
  const [token,         setToken]         = useState<string>("");
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState("");
  const [refreshing,    setRefreshing]    = useState(false);
  const [showTodayOnly, setShowTodayOnly] = useState(true);
  const [activeTab,     setActiveTab]     = useState<TabType>("all");
  const [expandedIds,   setExpandedIds]   = useState<Set<number>>(new Set());
  const hasScrolledToHighlight = useRef(false);
  
  // Branch filtering for brand owners
  const [branches, setBranches] = useState<{id: number; name: string}[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [branchesLoading, setBranchesLoading] = useState(false);
  
  // Review modal state
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  // Mark order-related notifications as read when visiting this page.
  // ``order_item_added`` covers items appended to an existing order (staff or
  // customer) — it was missing here, so those bells never cleared when the
  // admin opened the order they referred to.
  useMarkNotificationsRead([
    'new_order',
    'order_item_added',
    'order_status_changed',
    // Hand-off / coverage alerts all point at this board, so opening it is the
    // moment they are handled — leaving them unread would make the bell lie.
    'order_dispatched',
    'order_nudged',
    'order_escalated',
  ]);
  const [reviewOrder, setReviewOrder] = useState<Order | null>(null);

  // Staff order, add item, print bill modals
  const [staffOrderOpen, setStaffOrderOpen] = useState(false);
  const [addItemOrderId, setAddItemOrderId] = useState<number | null>(null);
  const [printBillOrderId, setPrintBillOrderId] = useState<number | null>(null);
  const [sendingBillId, setSendingBillId] = useState<number | null>(null);
  const [sentBillIds, setSentBillIds] = useState<Set<number>>(new Set());

  const handleSendBill = async (orderId: number) => {
    setSendingBillId(orderId);
    try {
      const res = await apiFetch(`/api/v1/admin/orders/${orderId}/send-bill/`, {
        method: 'POST',
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || errData.detail || 'Failed to send bill email');
        return;
      }
      setSentBillIds((prev) => new Set(prev).add(orderId));
      alert('📧 Bill email sent to customer!');
    } catch {
      alert('Failed to send bill email');
    } finally {
      setSendingBillId(null);
    }
  };

  useRequirePermission("viewOrders");
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  const monthlyOrders = orders.filter(o => {
    const d = new Date(o.created_on);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  });

  const monthlyRevenue = monthlyOrders
    .filter(countsAsRevenue)
    .reduce((s, o) => s + parseFloat(o.total_price || '0'), 0);

  const handleOrderUpdated = useCallback((updatedOrder: Order) => {
    setOrders(prev =>
      prev.map(o =>
        o.id === updatedOrder.id ? updatedOrder : o
      )
    );
  }, []);

  const handleReviewClick = useCallback((order: Order) => {
    setReviewOrder(order);
    setReviewModalOpen(true);
  }, []);

  const toggleExpanded = useCallback((orderId: number) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  }, []);

  // Fetch branches for brand owners
  useEffect(() => {
    if (isBrandOwner) {
      setBranchesLoading(true);
      apiFetch('/api/v1/restaurant/branches/')
        .then(res => res.json())
        .then(data => {
          const branchList = Array.isArray(data) ? data : data.results ?? [];
          setBranches(branchList.map((b: any) => ({ id: b.id, name: b.name })));
        })
        .catch(() => {})
        .finally(() => setBranchesLoading(false));
    }
  }, [isBrandOwner]);

  const fetchOrders = useCallback(async (currentToken: string, isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const results: Order[] = [];

      if (currentToken) {
        try {
          const branchParam = selectedBranch ? `&branch=${selectedBranch}` : '';
          const tokenRes = await apiFetch(
            `/api/v1/admin/orders/?token=${encodeURIComponent(currentToken)}&page_size=100${branchParam}`,
          );
          if (tokenRes.ok) {
            const data = await tokenRes.json();
            const list: Order[] = Array.isArray(data) ? data : (data.results ?? []);
            results.push(...list);
          }
        } catch { /* silent */ }
      }

      try {
        const branchParam = selectedBranch ? `&branch=${selectedBranch}` : '';
        const jwtRes = await apiFetch(`/api/v1/admin/orders/?page_size=100${branchParam}`);
        if (jwtRes.ok) {
          const data = await jwtRes.json();
          const list: Order[] = Array.isArray(data) ? data : (data.results ?? []);
          results.push(...list);
        } else if (jwtRes.status === 401) {
          setError("Session expired. Please log in again.");
          return;
        }
      } catch { /* silent */ }

      if (results.length === 0 && !currentToken) {
        // No QR token and no orders via JWT — show empty state, not loading
        setOrders([]);
        setError("");
        return;
      }

      const merged = sortOrdersDesc(dedupeOrders(results));

      setOrders(merged);
      setError("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load orders.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedBranch]);

  /**
   * The board refetches after a coverage/hand-off action (accept, dispatch,
   * nudge, assign waiter, mark ready/served). Those endpoints return the single
   * updated order, but a dispatch also changes notifications and coverage, so
   * pulling the list keeps the stats cards honest.
   *
   * Declared after `fetchOrders` on purpose: a `useCallback` dependency array is
   * evaluated during render, so referencing `fetchOrders` above its declaration
   * would throw a temporal-dead-zone error.
   */
  const handleWorkflowAction = useCallback(() => {
    fetchOrders(token, true);
  }, [fetchOrders, token]);

  const handleWorkflowError = useCallback((message: string) => {
    setError(message);
  }, []);

  useEffect(() => {
    fetchQRToken().then((t) => {
      setToken(t);
      fetchOrders(t);
    });
  }, [fetchOrders]);

  // NOTE: Polling removed — Go SSE handles real-time order updates.
  // The RealtimeProvider subscribes to order_created/order_updated events
  // and updates the orders state directly. No need for periodic polling.

  useEffect(() => {
    if (!highlightId || orders.length === 0 || hasScrolledToHighlight.current) return;

    const id = Number(highlightId);
    const match = orders.find(o => o.id === id);
    if (!match) return;

    setShowTodayOnly(false);
    setActiveTab("all");
    setExpandedIds(prev => new Set(prev).add(id));

    setTimeout(() => {
      (document.getElementById(`order-row-${id}`) ?? document.getElementById(`order-row-m-${id}`))?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 150);

    hasScrolledToHighlight.current = true;
  }, [highlightId, orders]);


  // Real-time order updates come from the admin layout's single shared SSE
  // stream. The old per-page EventSource pointed at a wrong URL, so it 404'd
  // and reconnected every 3 seconds forever (reconnect storm + double stream).
  const realtime = useRealtimeStream();

  useEffect(() => {
    if (!realtime) return;
    const unCreated = realtime.subscribe('order_created', (newOrder: Order) => {
      setOrders(prev => {
        if (prev.some(o => o.id === newOrder.id)) return prev; // avoid dupes
        return sortOrdersDesc([{ ...newOrder, items: newOrder.items ?? [] }, ...prev]);
      });
    });
    const unUpdated = realtime.subscribe('order_updated', (updated: Order) => {
      // SSE payload is lightweight — re-fetch the full order to get
      // complete admin serializer data (menu details, batches, etc.)
      setOrders(prev =>
        sortOrdersDesc(
          prev.map(o => {
            if (o.id !== updated.id) return o;
            // Optimistically update status immediately for instant UI feedback
            return { ...o, ...updated };
          }),
        ),
      );
      // Then re-fetch full order data in background for complete accuracy
      apiFetch(`/api/v1/admin/orders/${updated.id}/`).then(res => {
        if (res.ok) {
          res.json().then((full: Order) => {
            setOrders(prev => sortOrdersDesc(prev.map(o => o.id === full.id ? full : o)));
          });
        }
      }).catch(() => {});
    });
    return () => {
      unCreated();
      unUpdated();
    };
  }, [realtime]);

  const todayOrders = useMemo(() => {
    if (!showTodayOnly) return orders;
    // Compare **local** calendar days. The old `toISOString()` comparison used
    // the UTC day, so an order placed in the local morning counted as
    // "yesterday" and was hidden from this default view (while still showing on
    // the workspace boards) — the exact admin-vs-board mismatch we hit.
    const localDay = (value: string | Date) => {
      const d = typeof value === 'string' ? new Date(value) : value;
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${d.getFullYear()}-${month}-${day}`;
    };
    const today = localDay(new Date());
    // Use the last-change time so an existing order that receives new items
    // today still appears (and sorts to the top).
    return orders.filter((o) => localDay(o.updated_on ?? o.created_on) === today);
  }, [orders, showTodayOnly]);

  const pendingOrders = useMemo(() => {
    // Open work is never date-hidden — the same rule the kitchen/waiter/billing
    // boards follow. A pending order from a previous day must still surface
    // here instead of only on the dashboard's wide-window counter.
    return orders.filter(o => ['pending', 'confirmed', 'preparing'].includes(o.status));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (activeTab === "online") return todayOrders.filter(isOnlineOrder);
    if (activeTab === "table")  return todayOrders.filter((o) => !isOnlineOrder(o));
    if (activeTab === "pending") return pendingOrders;
    return todayOrders;
  }, [todayOrders, activeTab, pendingOrders]);

  const onlineCount   = todayOrders.filter(isOnlineOrder).length;
  const tableCount    = todayOrders.filter((o) => !isOnlineOrder(o)).length;
  const pendingCount  = pendingOrders.length;
  const revenueOrders = todayOrders.filter(countsAsRevenue);
  const totalRevenue  = revenueOrders.reduce((s, o) => s + parseFloat(o.total_price || "0"), 0);
  const onlineRevenue = revenueOrders.filter(isOnlineOrder).reduce((s, o) => s + parseFloat(o.total_price || "0"), 0);
  const tableRevenue  = revenueOrders.filter((o) => !isOnlineOrder(o)).reduce((s, o) => s + parseFloat(o.total_price || "0"), 0);

if (loading) return (
  <SubscriptionGuard>
    <div className="px-2 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <Skeleton className="h-8 w-64 bg-gray-200" />
          <Skeleton className="h-4 w-72 mt-2 bg-gray-200" />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Skeleton className="h-10 w-24 bg-gray-200" />
          <Skeleton className="h-10 w-24 bg-gray-200" />
          <Skeleton className="h-10 w-28 bg-gray-200" />
        </div>
      </div>

      {/* Stats Cards Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            className="rounded-2xl p-4 sm:p-5 flex flex-col gap-1"
            style={{ background: "#fff", border: "1px solid rgba(0,0,0,0.07)" }}
          >
            <Skeleton className="h-3 w-20 bg-gray-200" />
            <Skeleton className="h-8 w-24 bg-gray-200" />
            <Skeleton className="h-3 w-16 bg-gray-200" />
          </div>
        ))}
      </div>

      <div className="flex gap-1 p-1 rounded-2xl w-fit" style={{ background: "#f3f4f6" }}>
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-10 w-28 bg-gray-200 rounded-xl" />
        ))}
      </div>

      <Card style={{ border: "1px solid rgba(0,0,0,0.07)" }}>
        <CardHeader>
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-40 bg-gray-200" />
            <Skeleton className="h-4 w-48 bg-gray-200" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "2px solid #f3f4f6" }}>
                  {[...Array(7)].map((_, i) => (
                    <th key={i} className="py-3 px-4 text-left">
                      <Skeleton className="h-3 w-16 bg-gray-200" />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {[...Array(5)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(7)].map((_, j) => (
                      <td key={j} className="py-4 px-4">
                        <Skeleton className="h-5 w-full max-w-[120px] bg-gray-200" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  </SubscriptionGuard>
);

  return (
    <SubscriptionGuard>
      <div className="px-2 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-6 max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-secondary">Orders Management</h1>
            <p className="text-secondary text-sm mt-1">Live via SSE</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Branch filter for brand owners */}
            {isBrandOwner && branches.length > 0 && (
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-600 whitespace-nowrap">Branch:</label>
                <select
                  value={selectedBranch ?? ''}
                  onChange={(e) => setSelectedBranch(e.target.value ? Number(e.target.value) : null)}
                  className="px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  disabled={branchesLoading}
                >
                  <option value="">All Branches</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            )}
            <Button
              variant={showTodayOnly ? "default" : "outline"}
              onClick={() => setShowTodayOnly(true)}
              className="flex items-center gap-2 text-sm"
              style={showTodayOnly ? { background: "#513012" } : {}}
            >
              <Calendar className="w-4 h-4" /> Today
            </Button>
            <Button
              variant={!showTodayOnly ? "default" : "outline"}
              onClick={() => setShowTodayOnly(false)}
              className="text-sm"
              style={!showTodayOnly ? { background: "#513012" } : {}}
            >
              All Orders
            </Button>
            <Button
              onClick={() => fetchOrders(token, true)}
              disabled={refreshing}
              variant="outline"
              className="flex items-center gap-2 text-sm"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        </div>

        {/* Who is on the floor right now (drives waiter auto-assignment) */}
        <WaiterStatusPanel />

        {/* Error */}
        {error && error !== "NO_TOKEN" && (
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
            <button onClick={() => fetchOrders(token, true)} className="ml-auto underline">Retry</button>
          </div>
        )}

        {!token && currentUser?.role !== 'staff' && (
          <div className="flex items-center gap-3 p-4 border border-accent rounded-xl text-primary text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>QR token not found — table orders won&apos;t appear. <a href="/restaurant-admin/menu/qr" className="underline font-semibold">Generate a QR code →</a></span>
          </div>
        )}

        
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <StatCard label="Total Orders"  value={todayOrders.length} sub={`Rs. ${totalRevenue.toFixed(0)}`}  accent="#513012" />
          <StatCard label="Online Orders" value={onlineCount}         sub={`Rs. ${onlineRevenue.toFixed(0)}`} accent="#16a34a" />
          <StatCard label="Table Orders"  value={tableCount}          sub={`Rs. ${tableRevenue.toFixed(0)}`}  accent="#b45309" />
          <StatCard label="Today Revenue"   value={`Rs. ${totalRevenue.toFixed(0)}`}   sub={`${todayOrders.length} orders`}   accent="#513012" />
          {/* Monthly revenue is financial data — hidden from staff accounts.
              Full-width on mobile so the last card doesn't dangle alone. */}
          {currentUser?.role !== 'staff' && (
            <div className="col-span-2 sm:col-span-1">
              <StatCard label="Monthly Revenue" value={`Rs. ${monthlyRevenue.toFixed(0)}`} sub={`${monthlyOrders.length} orders`} accent="#7e22ce" />
            </div>
          )}
        </div>

        {/* Branch Summary for Brand Owners */}
        {isBrandOwner && branches.length > 0 && !selectedBranch && (
          <div className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5" style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
            <h3 className="text-sm font-bold text-gray-700 mb-3">Branch Summary</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {branches.map(branch => {
                const branchOrders = orders.filter(o => {
                  // Match by restaurant FK id (reliable) or fallback to name match
                  if (typeof o.restaurant === 'number') return o.restaurant === branch.id;
                  const name = o.restaurant_name || '';
                  return name.toLowerCase() === branch.name.toLowerCase();
                });
                const branchRevenue = branchOrders
                  .filter(countsAsRevenue)
                  .reduce((s, o) => s + parseFloat(o.total_price || '0'), 0);
                return (
                  <button
                    key={branch.id}
                    onClick={() => setSelectedBranch(branch.id)}
                    className="text-left p-3 rounded-xl border border-gray-100 hover:border-secondary/30 hover:bg-secondary/5 transition-all"
                  >
                    <p className="text-xs font-semibold text-gray-500 truncate">{branch.name}</p>
                    <p className="text-lg font-bold text-secondary">{branchOrders.length}</p>
                    <p className="text-xs text-gray-400">Rs. {branchRevenue.toFixed(0)}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

     
        <div className="flex flex-wrap gap-1 p-1 rounded-2xl w-fit" style={{ background: "#f3f4f6" }}>
          {(
            [
              { key: "all",    label: "All",             icon: null },
              { key: "pending", label: "Pending",         icon: <Timer size={13} /> },
              { key: "online", label: "Online",          icon: <Truck size={13} /> },
              { key: "table",  label: "Table / Dine-in", icon: <UtensilsCrossed size={13} /> },
            ] as { key: TabType; label: string; icon: React.ReactNode }[]
          ).map(({ key, label, icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition-all whitespace-nowrap"
              style={
                activeTab === key
                  ? {
                      background: key === "pending" ? "#b45309" : key === "online" ? "#16a34a" : key === "table" ? "#b45309" : "#513012",
                      color: "#fff",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
                    }
                  : { color: "#6b7280" }
              }
            >
              {icon} {label}
              <span
                className="ml-1 px-1.5 py-0.5 rounded-full text-xs font-bold"
                style={{
                  background: activeTab === key ? "rgba(255,255,255,0.2)" : "secondary",
                  color: activeTab === key ? "#fff" : "#374151",
                }}
              >
                {key === "all" ? todayOrders.length : key === "pending" ? pendingCount : key === "online" ? onlineCount : tableCount}
              </span>
            </button>
          ))}

          {/* New Staff Order Button */}
          <button
            onClick={() => setStaffOrderOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ml-auto"
            style={{ background: '#513012', color: '#fff', boxShadow: '0 2px 8px rgba(81,48,18,0.2)' }}
          >
            <ShoppingCart size={14} /> New Order
          </button>
        </div>

   
        <Card style={{ border: "1px solid rgba(0,0,0,0.07)", boxShadow: "0 2px 12px rgba(0,0,0,0.04)" }}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-800">
                {activeTab === "all" ? "All Orders" : activeTab === "online" ? "🚚 Online Orders" : "🍽️ Table Orders"}
                <span className="text-sm font-normal text-secondary ml-2">({filteredOrders.length})</span>
              </h2>
              <p className="text-xs text-secondary">Click a row to expand · Change status in expanded view</p>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {filteredOrders.length === 0 ? (
              <div className="text-center py-20 text-secondary">
                <div className="text-5xl mb-4">
                  {activeTab === "online" ? "🚚" : activeTab === "table" ? "🍽️" : "📋"}
                </div>
                <p className="font-medium">No orders found</p>
                <p className="text-sm mt-1">
                  {showTodayOnly ? "No orders placed today yet." : "No orders available."}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop / tablet: data table (hidden on phones) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm min-w-[860px]">
                    <thead>
                      <tr style={{ borderBottom: "2px solid #f3f4f6" }}>
                        <th className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-secondary">Order</th>
                        <th className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-secondary">Customer</th>
                        <th className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-secondary">Location</th>
                        <th className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-secondary">Status</th>
                        <th className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-secondary">Time</th>
                        <th className="py-3 px-4 text-left text-xs font-bold uppercase tracking-wider text-secondary">Items</th>
                        <th className="py-3 px-4 text-right text-xs font-bold uppercase tracking-wider text-secondary">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {filteredOrders.map((order) => (
                        <OrderRow
                          key={order.id}
                          order={order}
                          expanded={expandedIds.has(order.id)}
                          highlighted={highlightId === String(order.id)}
                          onToggle={toggleExpanded}
                          onOrderUpdated={handleOrderUpdated}
                          onReviewClick={handleReviewClick}
                          onAddItem={setAddItemOrderId}
                          onPrintBill={setPrintBillOrderId}
                          onSendBill={handleSendBill}
                          billAlreadySent={sentBillIds.has(order.id)}
                          onWorkflowAction={handleWorkflowAction}
                          onWorkflowError={handleWorkflowError}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile: stacked order cards */}
                <div className="md:hidden space-y-3 p-3">
                  {filteredOrders.map((order) => (
                    <MobileOrderCard
                      key={order.id}
                      order={order}
                      expanded={expandedIds.has(order.id)}
                      highlighted={highlightId === String(order.id)}
                      onToggle={toggleExpanded}
                      onOrderUpdated={handleOrderUpdated}
                      onReviewClick={handleReviewClick}
                      onAddItem={setAddItemOrderId}
                      onPrintBill={setPrintBillOrderId}
                      onSendBill={handleSendBill}
                      billAlreadySent={sentBillIds.has(order.id)}
                      onWorkflowAction={handleWorkflowAction}
                      onWorkflowError={handleWorkflowError}
                    />
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Review Modal */}
      {reviewOrder && (
        <OrderReviewModal
          isOpen={reviewModalOpen}
          onClose={() => {
            setReviewModalOpen(false);
            setReviewOrder(null);
          }}
          orderId={reviewOrder.id}
          items={reviewOrder.items}
          onSuccess={() => {
            // Refresh orders after review submission
            fetchOrders(token);
          }}
        />
      )}

      {/* Staff Order Modal */}
      <StaffOrderModal
        isOpen={staffOrderOpen}
        onClose={() => setStaffOrderOpen(false)}
        onOrderCreated={() => {
          fetchOrders(token);
          setStaffOrderOpen(false);
        }}
      />

      {/* Add Item Modal */}
      {addItemOrderId && (
        <AddItemModal
          isOpen={true}
          orderId={addItemOrderId}
          onClose={() => setAddItemOrderId(null)}
          onItemAdded={() => {
            fetchOrders(token);
            setAddItemOrderId(null);
          }}
        />
      )}

      {/* Print Bill Modal */}
      {printBillOrderId && (
        <PrintBill
          isOpen={true}
          orderId={printBillOrderId}
          onClose={() => setPrintBillOrderId(null)}
        />
      )}
    </SubscriptionGuard>
  );
}