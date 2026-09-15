'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Plus, Search, UtensilsCrossed, Edit3 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface MenuItem {
  id: number;
  name: string;
  price: string;
  price_with_vat?: string;
}

interface AddItemModalProps {
  isOpen: boolean;
  orderId: number;
  onClose: () => void;
  onItemAdded: () => void;
  /**
   * Render prices. False for price-blind roles (a dedicated waiter taking an
   * extra order at the table): prices are hidden here *and* the custom-item tab
   * disappears, because the API refuses a hand-typed price from them.
   */
  showPrices?: boolean;
}
// Helper to extract clean error message
function getErrorMessage(err: any): string {
  if (!err) return 'Something went wrong. Please try again.';
  if (typeof err === 'string') return err;
  if (err.detail) return err.detail;
  if (err.message) return err.message;
  if (err.error) return err.error;
  if (err.errors) {
    const errorMessages = Object.values(err.errors).flat();
    if (errorMessages.length > 0) return errorMessages.join(', ');
  }
  if (err.non_field_errors) {
    return Array.isArray(err.non_field_errors) 
      ? err.non_field_errors.join('. ') 
      : err.non_field_errors;
  }
  // Field errors
  for (const [key, value] of Object.entries(err)) {
    if (['detail', 'message', 'error', 'errors', 'non_field_errors'].includes(key)) continue;
    if (Array.isArray(value)) return `${key}: ${value.join(', ')}`;
    if (typeof value === 'string') return `${key}: ${value}`;
    if (typeof value === 'object' && value !== null) {
      const nested = getErrorMessage(value);
      if (nested) return nested;
    }
  }
  return 'Something went wrong. Please try again.';
}
export default function AddItemModal({
  isOpen,
  orderId,
  onClose,
  onItemAdded,
  showPrices = true,
}: AddItemModalProps) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [selectedMenuId, setSelectedMenuId] = useState<number | null>(null);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      fetchMenuItems();
      setSelectedMenuId(null);
      setCustomName('');
      setCustomPrice('');
      setQuantity(1);
      setNotes('');
      setIsCustom(false);
      setError('');
      setSearchQuery('');
    }
  }, [isOpen]);

  // Safety net: a price-blind caller can never be in custom mode, whatever the
  // component's previous state was.
  useEffect(() => {
    if (!showPrices) setIsCustom(false);
  }, [showPrices]);

  useEffect(() => {
    if (isOpen && !isCustom) searchRef.current?.focus();
  }, [isOpen, isCustom]);

  const fetchMenuItems = async () => {
    try {
      const res = await apiFetch('/api/v1/menu/?status=true');
      if (res.ok) {
        const data = await res.json();
        setMenuItems(data.results || []);
      }
    } catch { /* ignore */ }
  };

  const filteredMenu = searchQuery
    ? menuItems.filter(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : menuItems;

  const handleSubmit = async () => {
    if (!isCustom && !selectedMenuId) {
      setError('Select a menu item or switch to custom item');
      return;
    }
    if (isCustom && (!customName || !customPrice)) {
      setError('Enter item name and price');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const body: any = { quantity };
      if (isCustom && showPrices) {
        body.custom_name = customName;
        body.custom_price = parseFloat(customPrice);
      } else {
        body.menu_id = selectedMenuId;
      }
      if (notes) body.notes = notes;

      const res = await apiFetch(`/api/v1/admin/orders/${orderId}/add-item/`, {
        method: 'POST',
        body: JSON.stringify(body),
      });

     if (!res.ok) {
  const errData = await res.json().catch(() => ({}));
  const msg = getErrorMessage(errData) || `Failed (${res.status})`;
  throw new Error(msg);
}

      onItemAdded();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to add item');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const customMode = showPrices && isCustom;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div
        className="bg-white rounded-2xl overflow-hidden flex flex-col"
        style={{ boxShadow: '0 25px 50px rgba(0,0,0,0.25)', width: '100%', maxWidth: 440, maxHeight: '85vh' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: '#16a34a', color: '#fff' }}>
              <Plus size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Add Item</h2>
              <p className="text-xs text-gray-400">Order #{orderId}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 transition-colors">
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Mode toggle — only meaningful when prices are visible; the custom
              line needs a price, which a price-blind role may not supply. */}
          <div className={`flex gap-2 ${showPrices ? '' : 'hidden'}`}>
            <button
              onClick={() => setIsCustom(false)}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all"
              style={{
                background: !isCustom ? '#f0faf4' : '#f9fafb',
                color: !isCustom ? '#16a34a' : '#6b7280',
                border: `1.5px solid ${!isCustom ? 'rgba(22,163,74,0.3)' : '#e5e7eb'}`,
              }}
            >
              <UtensilsCrossed size={14} /> Menu Item
            </button>
            <button
              onClick={() => setIsCustom(true)}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all"
              style={{
                background: isCustom ? '#fef3c7' : '#f9fafb',
                color: isCustom ? '#b45309' : '#6b7280',
                border: `1.5px solid ${isCustom ? 'rgba(180,83,9,0.3)' : '#e5e7eb'}`,
              }}
            >
              <Edit3 size={14} /> Custom Item
            </button>
          </div>

          {!customMode ? (
            <>
              {/* Search */}
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  ref={searchRef}
                  type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search menu items..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                />
              </div>
              {/* Menu list */}
              <div className="max-h-56 overflow-y-auto border border-gray-100 rounded-xl">
                {filteredMenu.length === 0 ? (
                  <p className="text-center text-gray-400 text-sm py-6">No items found</p>
                ) : (
                  filteredMenu.map(item => (
                    <button
                      key={item.id}
                      onClick={() => setSelectedMenuId(item.id)}
                      className="w-full text-left px-4 py-3 hover:bg-gray-50 flex items-center justify-between text-sm transition-colors border-b border-gray-50 last:border-0"
                      style={{
                        background: selectedMenuId === item.id ? '#f0faf4' : undefined,
                        borderLeft: selectedMenuId === item.id ? '3px solid #16a34a' : '3px solid transparent',
                      }}
                    >
                      <span className="font-medium text-gray-800">{item.name}</span>
                      {showPrices && (
                        <span className="text-xs font-bold" style={{ color: '#513012' }}>Rs. {item.price_with_vat || item.price}</span>
                      )}
                    </button>
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1.5">Item Name</label>
                <input
                  type="text" value={customName} onChange={e => setCustomName(e.target.value)}
                  placeholder="e.g. Extra Rice, Special Request"
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1.5">Price (Rs.)</label>
                <input
                  type="number" value={customPrice} onChange={e => setCustomPrice(e.target.value)}
                  placeholder="0" min={0}
                  className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                />
              </div>
            </>
          )}

          {/* Quantity */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5">Quantity</label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold border border-gray-200 hover:bg-gray-100"
              >−</button>
              <span className="w-10 text-center text-lg font-bold text-gray-800">{quantity}</span>
              <button
                onClick={() => setQuantity(quantity + 1)}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold border border-gray-200 hover:bg-gray-100"
              >+</button>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1.5">Notes (optional)</label>
            <input
              type="text" value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="Any special instructions..."
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
            />
          </div>

         {error && (
  <div className="animate-in slide-in-from-top-2 duration-300">
    <div className="relative px-4 py-3 rounded-xl border-2 border-red-500/50 bg-red-50 shadow-lg shadow-red-500/10">
      <div className="flex items-center gap-3">
        <div className="flex-shrink-0">
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <p className="flex-1 text-sm font-medium text-red-800">{error}</p>
        <button 
          onClick={() => setError('')}
          className="flex-shrink-0 p-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  </div>
)}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 shrink-0">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-40"
            style={{ background: submitting ? '#ccc' : '#16a34a' }}
          >
            {submitting ? 'Adding...' : 'Add to Order'}
          </button>
        </div>
      </div>
    </div>
  );
}
