'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Plus, Trash2, ShoppingCart, Search, User, MapPin, FileText } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface MenuItem {
  id: number;
  name: string;
  price: string;
  price_with_vat?: string;
  category: number;
  category_name?: string;
}

interface OrderItem {
  menu_id?: number;
  custom_name?: string;
  custom_price?: number;
  quantity: number;
  notes?: string;
}

interface StaffOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: (orderId: number) => void;
  /**
   * Render prices and the running total. False for price-blind roles (a
   * dedicated waiter writing down a walk-in order): prices stay hidden and the
   * custom-item line disappears, because the API refuses a hand-typed price from
   * them. The server prices every line from the menu.
   */
  showPrices?: boolean;
}

export default function StaffOrderModal({
  isOpen,
  onClose,
  onOrderCreated,
  showPrices = true,
}: StaffOrderModalProps) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [items, setItems] = useState<OrderItem[]>([{ quantity: 1 }]);
  const [tableName, setTableName] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      fetchMenuItems();
      setItems([{ quantity: 1 }]);
      setTableName('');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setBillNumber('');
      setNotes('');
      setError('');
      setSearchQuery('');
      setShowSearch(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (showSearch && searchRef.current) {
      searchRef.current.focus();
    }
  }, [showSearch]);

  // Close search dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSearch(false);
        setSearchQuery('');
      }
    }
    if (showSearch) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [showSearch]);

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

  const updateItem = (index: number, field: keyof OrderItem, value: any) => {
    setItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const addMenuItem = (menu: MenuItem) => {
    // Check if already added — increment quantity
    const existingIdx = items.findIndex(i => i.menu_id === menu.id);
    if (existingIdx >= 0) {
      updateItem(existingIdx, 'quantity', items[existingIdx].quantity + 1);
    } else {
      // Find first empty custom slot or append
      const emptyIdx = items.findIndex(i => !i.menu_id && !i.custom_name);
      if (emptyIdx >= 0) {
        updateItem(emptyIdx, 'menu_id', menu.id);
        updateItem(emptyIdx, 'quantity', 1);
      } else {
        setItems(prev => [...prev, { menu_id: menu.id, quantity: 1 }]);
      }
    }
    setShowSearch(false);
    setSearchQuery('');
  };

  const addCustomItem = () => {
    setItems(prev => [...prev, { custom_name: '', custom_price: 0, quantity: 1 }]);
  };

  const removeItem = (index: number) => {
    if (items.length <= 1) return;
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  const getItemDisplay = (item: OrderItem) => {
    if (item.menu_id) {
      const menu = menuItems.find(m => m.id === item.menu_id);
      return menu ? { name: menu.name, unitPrice: parseFloat(menu.price_with_vat || menu.price) } : { name: 'Unknown', unitPrice: 0 };
    }
    return { name: item.custom_name || 'Unnamed item', unitPrice: item.custom_price || 0 };
  };

  const calculateTotal = () => {
    return items.reduce((sum, item) => {
      const { unitPrice } = getItemDisplay(item);
      return sum + unitPrice * item.quantity;
    }, 0);
  };

  const handleSubmit = async () => {
    const validItems = items.filter(i =>
      showPrices ? (i.menu_id || (i.custom_name && i.custom_price)) : i.menu_id,
    );
    if (validItems.length === 0) {
      setError('Add at least one item');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const payload: any = {
        table_number: tableName || null,
        customer_name: customerName,
        customer_email: customerEmail || undefined,
        customer_phone: customerPhone || undefined,
        bill_number: billNumber || undefined,
        notes: notes || undefined,
        items: validItems.map(item => {
          if (item.menu_id) {
            return { menu_id: item.menu_id, quantity: item.quantity, notes: item.notes || '' };
          }
          return {
            custom_name: item.custom_name,
            custom_price: item.custom_price,
            quantity: item.quantity,
            notes: item.notes || '',
          };
        }),
      };

      const res = await apiFetch('/api/v1/admin/orders/create-staff-order/', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const msg = errData.errors
          ? Object.values(errData.errors).flat().join(', ')
          : errData.detail || `Failed (${res.status})`;
        throw new Error(msg);
      }

      onOrderCreated((await res.json()).id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div
        className="bg-white rounded-2xl flex flex-col overflow-hidden"
        style={{
          boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
          width: '100%',
          maxWidth: 720,
          maxHeight: '90vh',
        }}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: '#513012', color: '#fff' }}>
              <ShoppingCart size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">New Staff Order</h2>
              <p className="text-xs text-gray-400">Create order for a walk-in customer</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 transition-colors">
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        {/* ── Body (scrollable) ── */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* Row 1: Table + Customer */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Table / Room" icon={<MapPin size={13} />}>
              <input
                type="text" value={tableName} onChange={e => setTableName(e.target.value)}
                placeholder="e.g. 5, VIP, T99"
                className="field-input"
              />
            </Field>
            <Field label="Customer Name" icon={<User size={13} />}>
              <input
                type="text" value={customerName} onChange={e => setCustomerName(e.target.value)}
                placeholder="Walk-in customer"
                className="field-input"
              />
            </Field>
            <Field label="Phone (optional)">
              <input
                type="tel" value={customerPhone} onChange={e => setCustomerPhone(e.target.value)}
                placeholder="98XXXXXXXX"
                className="field-input"
              />
            </Field>
            <Field label="Email (optional)">
              <input
                type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)}
                placeholder="customer@email.com"
                className="field-input"
              />
            </Field>
            <Field label="Invoice No (optional)">
              <input
                type="text" value={billNumber} onChange={e => setBillNumber(e.target.value)}
                placeholder="Auto-generated if empty"
                className="field-input"
              />
            </Field>
          </div>

          {/* ── Add Items Section ── */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-gray-700">Order Items</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => { setShowSearch(true); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={{ background: '#f0faf4', color: '#16a34a', border: '1px solid rgba(22,163,74,0.2)' }}
                >
                  <Search size={12} /> Add Menu Item
                </button>
                {/* A custom item carries a hand-typed price, so it only exists
                    for callers who can see prices. */}
                {showPrices && (
                  <button
                    onClick={addCustomItem}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                    style={{ background: '#fef3c7', color: '#b45309', border: '1px solid rgba(180,83,9,0.2)' }}
                  >
                    <Plus size={12} /> Custom Item
                  </button>
                )}
              </div>
            </div>

            {/* Search dropdown */}
            {showSearch && (
              <div ref={searchBoxRef} className="mb-3 relative">
                <div className="flex items-center gap-2 mb-2">
                  <div className="relative flex-1">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                      ref={searchRef}
                      type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Type to search menu items..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-secondary/30"
                    />
                  </div>
                  <button onClick={() => { setShowSearch(false); setSearchQuery(''); }} className="text-xs text-gray-400 hover:text-gray-600 px-2">Close</button>
                </div>
                <div className="max-h-48 overflow-y-auto border border-gray-100 rounded-xl bg-white shadow-lg">
                  {filteredMenu.length === 0 ? (
                    <p className="text-center text-gray-400 text-sm py-4">No items found</p>
                  ) : (
                    filteredMenu.map(item => (
                      <button
                        key={item.id}
                        onClick={() => addMenuItem(item)}
                        className="w-full text-left px-4 py-2.5 hover:bg-gray-50 flex items-center justify-between text-sm transition-colors border-b border-gray-50 last:border-0"
                      >
                        <span className="font-medium text-gray-800">{item.name}</span>
                        {showPrices && (
                          <span className="text-xs font-bold" style={{ color: '#513012' }}>Rs. {item.price_with_vat || item.price}</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Item list */}
            <div className="space-y-2">
              {items.map((item, index) => {
                const display = getItemDisplay(item);
                const isMenu = !!item.menu_id;
                return (
                  <div
                    key={index}
                    className="flex flex-wrap items-center gap-x-2 gap-y-1.5 p-3 rounded-xl border transition-colors"
                    style={{
                      borderColor: isMenu ? 'rgba(22,163,74,0.2)' : item.custom_name ? 'rgba(180,83,9,0.2)' : '#e5e7eb',
                      background: isMenu ? '#f8fffa' : item.custom_name ? '#fffcf5' : '#fafafa',
                    }}
                  >
                    {/* Badge */}
                    <span
                      className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded"
                      style={{
                        background: isMenu ? '#dcfce7' : '#fef3c7',
                        color: isMenu ? '#16a34a' : '#b45309',
                      }}
                    >
                      {isMenu ? 'MENU' : showPrices ? 'CUSTOM' : 'ITEM'}
                    </span>

                    {/* For menu items: show name. For custom: show inputs */}
                    {isMenu ? (
                      <span className="text-sm font-medium text-gray-800 truncate min-w-0 flex-1 basis-0 sm:basis-auto">{display.name}</span>
                    ) : !showPrices ? (
                      <span className="min-w-0 flex-1 basis-full text-xs text-gray-400 sm:basis-0">
                        Pick a dish with &ldquo;Add Menu Item&rdquo;
                      </span>
                    ) : (
                      <div className="flex items-center gap-2 min-w-0 flex-1 basis-full sm:basis-0">
                        <input
                          type="text" value={item.custom_name || ''} onChange={e => updateItem(index, 'custom_name', e.target.value)}
                          placeholder="Item name"
                          className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-gray-200 text-xs focus:outline-none focus:ring-1 focus:ring-secondary/30"
                        />
                        <input
                          type="number" value={item.custom_price || ''} onChange={e => updateItem(index, 'custom_price', parseFloat(e.target.value) || 0)}
                          placeholder="Rs."
                          className="w-20 px-2 py-1.5 rounded-lg border border-gray-200 text-xs text-right focus:outline-none focus:ring-1 focus:ring-secondary/30"
                        />
                      </div>
                    )}

                    {/* Quantity controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => updateItem(index, 'quantity', Math.max(1, item.quantity - 1))}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold border border-gray-200 hover:bg-gray-100 active:bg-gray-200 transition-colors"
                      >−</button>
                      <span className="w-8 text-center text-sm font-bold text-gray-800">{item.quantity}</span>
                      <button
                        onClick={() => updateItem(index, 'quantity', item.quantity + 1)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold border border-gray-200 hover:bg-gray-100 active:bg-gray-200 transition-colors"
                      >+</button>
                    </div>

                    {/* Subtotal */}
                    <span className={`text-sm font-bold shrink-0 min-w-[60px] text-right ${showPrices ? '' : 'hidden'}`} style={{ color: '#513012' }}>
                      Rs. {(display.unitPrice * item.quantity).toFixed(0)}
                    </span>

                    {/* Remove */}
                    <button
                      onClick={() => removeItem(index)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            {items.length === 0 && (
              <div className="text-center py-8 text-gray-400 text-sm">
                Click &quot;Add Menu Item&quot; or &quot;Custom Item&quot; to begin
              </div>
            )}
          </div>

          {/* Notes */}
          <Field label="Notes (optional)" icon={<FileText size={13} />}>
            <textarea
              value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="Special instructions for the kitchen..."
              rows={2}
              className="field-input resize-none"
            />
          </Field>

          {/* Error */}
          {error && (
            <div className="p-3 rounded-xl text-sm font-medium" style={{ background: '#fef2f2', color: '#991b1b', border: '1px solid rgba(153,27,27,0.15)' }}>
              {error}
            </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="px-6 py-4 border-t border-gray-100 shrink-0" style={{ background: '#fdf6ec' }}>
          {showPrices && (
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-bold text-gray-700">Order Total</span>
              <span className="text-2xl font-bold" style={{ color: '#513012' }}>Rs. {calculateTotal().toFixed(0)}</span>
            </div>
          )}
          <button
            onClick={handleSubmit}
            disabled={
              submitting ||
              items.filter(i =>
                showPrices ? (i.menu_id || (i.custom_name && i.custom_price)) : i.menu_id,
              ).length === 0
            }
            className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: '#513012' }}
          >
            {submitting ? 'Creating Order...' : 'Create Order'}
          </button>
        </div>
      </div>

      {/* Shared field styles */}
      <style jsx>{`
        .field-input {
          width: 100%;
          padding: 8px 12px;
          border-radius: 10px;
          border: 1px solid #e5e7eb;
          font-size: 13px;
          outline: none;
          transition: box-shadow 0.15s;
        }
        .field-input:focus {
          box-shadow: 0 0 0 2px rgba(184,147,106,0.25);
          border-color: #b8936a;
        }
      `}</style>
    </div>
  );
}

/* Small reusable field wrapper */
function Field({ label, icon, children }: { label: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-xs font-bold text-gray-500 mb-1.5">
        {icon && <span className="text-gray-400">{icon}</span>}
        {label}
      </label>
      {children}
    </div>
  );
}
