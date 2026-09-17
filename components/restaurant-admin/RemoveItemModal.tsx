'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, MinusCircle, Trash2, X } from 'lucide-react';

import { fetchAdminOrder, removeOrderItem, type WorkflowOrderItem } from '@/lib/orderWorkflow';

function getErrorMessage(err: unknown): string {
  if (!err) return 'Failed to remove the item.';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return err.message;
  return 'Failed to remove the item.';
}

interface RemoveItemModalProps {
  isOpen: boolean;
  orderId: number;
  onClose: () => void;
  onItemRemoved: () => void;
  /** Render prices. False for price-blind roles. */
  showPrices?: boolean;
}

/**
 * Remove an item from an order **before the bill is generated**.
 *
 * A guest who cancels one dish after ordering is common, and the counter has to
 * correct the slip before the guest pays — the API refuses this once the order
 * is billed, so the closing copy makes the rule visible.
 */
export default function RemoveItemModal({
  isOpen,
  orderId,
  onClose,
  onItemRemoved,
  showPrices = true,
}: RemoveItemModalProps) {
  const [items, setItems] = useState<WorkflowOrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const order = await fetchAdminOrder(orderId);
      setItems(order.items ?? []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (isOpen) {
      setConfirmId(null);
      load();
    }
  }, [isOpen, load]);

  const doRemove = async (itemId: number) => {
    setBusyId(itemId);
    setError('');
    try {
      await removeOrderItem(orderId, itemId);
      setConfirmId(null);
      await load();
      onItemRemoved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div
        className="flex flex-col overflow-hidden rounded-2xl bg-white"
        style={{ boxShadow: '0 25px 50px rgba(0,0,0,0.25)', width: '100%', maxWidth: 440, maxHeight: '85vh' }}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-600 text-white">
              <MinusCircle size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Remove Item</h2>
              <p className="text-xs text-gray-400">Order #{orderId} · before billing only</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 transition-colors hover:bg-gray-100">
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-5">
          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </p>
          )}

          {loading ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm text-gray-400">
              <Loader2 size={16} className="animate-spin" /> Loading items…
            </p>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-400">This order has no items.</p>
          ) : (
            items.map((item) => {
              const name =
                item.display_name || item.custom_name || item.menu?.name || `Item #${item.id}`;
              const lineTotal =
                item.subtotal != null
                  ? Number(item.subtotal)
                  : Number(item.price_at_order ?? 0) * item.quantity;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-gray-800">{name}</p>
                    <p className="text-xs text-gray-400">
                      {item.quantity} ×
                      {showPrices && Number.isFinite(lineTotal)
                        ? ` · Rs. ${lineTotal.toFixed(2)}`
                        : ''}
                    </p>
                  </div>
                  {confirmId === item.id ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => doRemove(item.id)}
                        disabled={busyId === item.id}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        {busyId === item.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Trash2 size={13} />
                        )}
                        Yes, remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        disabled={busyId === item.id}
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(item.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
