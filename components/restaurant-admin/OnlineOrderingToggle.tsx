'use client';

import { useState, useEffect } from 'react';
import { ShoppingBag, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

interface Props {
  restaurantId: string | null;
}

function authHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export default function OnlineOrderingToggle({ restaurantId }: Props) {
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [orderLimitReached, setOrderLimitReached] = useState(false);

  useEffect(() => {
    if (!restaurantId) { setLoading(false); return; }
    const fetchSetting = async () => {
      try {
        const [restRes, subRes] = await Promise.all([
          fetch(`${BASE_URL}/api/v1/restaurant/${restaurantId}/`, { headers: authHeaders() }),
          fetch(`${BASE_URL}/api/v1/subscription/subscriptions/current/`, { headers: authHeaders() }),
        ]);
        if (!restRes.ok) {
          setError(`Could not load settings (server ${restRes.status}). Make sure the database migration has been run.`);
          return;
        }
        const data = await restRes.json();
        if (data.accepts_online_orders !== undefined) {
          setEnabled(data.accepts_online_orders);
        }
        if (subRes.ok) {
          const subData = await subRes.json();
          setOrderLimitReached(!!subData.order_limit_reached);
        }
      } catch {
        setError('Could not load online delivery settings.');
      } finally { setLoading(false); }
    };
    fetchSetting();
  }, [restaurantId]);

  const handleToggle = async () => {
    if (!restaurantId) return;
    setSaving(true);
    setSuccess('');
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ accepts_online_orders: !enabled }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const detail = errData.detail || errData.error || `Server error (${res.status})`;
        setError(`Failed to update: ${detail}`);
        return;
      }
      setEnabled(!enabled);
      setSuccess(!enabled ? 'Online delivery enabled' : 'Online delivery disabled');
      setTimeout(() => setSuccess(''), 3000);
    } catch {
      setError('Network error — please try again.');
    } finally { setSaving(false); }
  };

  if (loading) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-secondary font-bold">
          <ShoppingBag className="w-5 h-5" /> Online Delivery
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between p-4 rounded-xl bg-gray-50 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${enabled ? 'bg-green-100' : 'bg-gray-200'}`}>
              <ShoppingBag size={18} className={enabled ? 'text-green-600' : 'text-gray-400'} />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">
                {enabled ? 'Online delivery is active' : 'Online delivery is disabled'}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {enabled
                  ? 'Customers can place online delivery orders'
                  : 'Delivery order button is hidden on the menu'}
              </p>
            </div>
          </div>

          <button
            onClick={handleToggle}
            disabled={saving || orderLimitReached}
            title={orderLimitReached ? 'Locked until the monthly order limit resets or you upgrade' : ''}
            className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: enabled ? '#22c55e' : '#d1d5db' }}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 mt-3 text-sm text-red-600 bg-red-50 p-2 rounded-lg">
            {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 mt-3 text-sm text-green-600">
            <CheckCircle2 size={14} />
            {success}
          </div>
        )}
        {orderLimitReached && (
          <div className="flex items-center gap-2 mt-3 text-sm text-amber-700 bg-amber-50 p-2 rounded-lg">
            <span className="font-semibold">Monthly order limit reached —</span>
            <span>online delivery is locked until the limit resets next month or you upgrade your plan.</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
