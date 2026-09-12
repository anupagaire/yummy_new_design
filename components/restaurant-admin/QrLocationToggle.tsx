'use client';

import { useState, useEffect } from 'react';
import { MapPin, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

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

export default function QrLocationToggle({ restaurantId }: Props) {
  const [enabled, setEnabled] = useState(true);
  const [radius, setRadius] = useState<string>('');
  const [hasCoords, setHasCoords] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!restaurantId) { setLoading(false); return; }
    const fetchSetting = async () => {
      try {
        const res = await fetch(`${BASE_URL}/api/v1/restaurant/${restaurantId}/`, {
          headers: authHeaders(),
        });
        if (!res.ok) {
          setError(`Could not load settings (server ${res.status}). Make sure the database migration has been run.`);
          return;
        }
        const raw = await res.json();
        // The API normally returns the object directly; unwrap defensively so a
        // `{ data: {...} }` envelope can never silently hide the saved values.
        const data = raw?.data ?? raw;
        if (data.qr_geo_enabled !== undefined) setEnabled(data.qr_geo_enabled);
        if (data.qr_geo_radius_meters != null) setRadius(String(data.qr_geo_radius_meters));
        setHasCoords(!!(data.latitude != null && data.longitude != null));
      } catch {
        setError('Could not load QR location settings.');
      } finally { setLoading(false); }
    };
    fetchSetting();
  }, [restaurantId]);

  const patchSetting = async (patch: Record<string, unknown>): Promise<boolean> => {
    if (!restaurantId) return false;
    setSaving(true);
    setSuccess('');
    setError('');
    try {
      const res = await fetch(`${BASE_URL}/api/v1/restaurant/${restaurantId}/`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const detail = errData.detail || errData.error || `Server error (${res.status})`;
        setError(`Failed to update: ${detail}`);
        return false;
      }
      return true;
    } catch {
      setError('Network error — please try again.');
      return false;
    } finally { setSaving(false); }
  };

  // Save immediately on toggle. The radius row (which used to hold the only Save
  // button) is hidden while the check is off, so an explicit save there made it
  // impossible to ever persist "off".
  const handleToggle = async () => {
    const next = !enabled;
    if (!(await patchSetting({ qr_geo_enabled: next }))) return;
    setEnabled(next);
    setSuccess(next ? 'QR location check enabled' : 'QR location check disabled');
    setTimeout(() => setSuccess(''), 3000);
  };

  const handleSaveRadius = async () => {
    const parsedRadius = radius.trim() === '' ? null : Number(radius);
    if (parsedRadius !== null && (!Number.isFinite(parsedRadius) || parsedRadius < 50 || parsedRadius > 50000)) {
      setError('Radius must be between 50 and 50,000 meters (or left empty for the default).');
      return;
    }
    if (!(await patchSetting({ qr_geo_radius_meters: parsedRadius }))) return;
    setSuccess(parsedRadius === null ? 'Radius reset to the default' : 'Allowed radius saved');
    setTimeout(() => setSuccess(''), 3000);
  };

  if (loading) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-secondary font-bold">
          <MapPin className="w-5 h-5" /> QR Order Location
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-4 rounded-xl bg-gray-50 border border-gray-100">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${enabled ? 'bg-green-100' : 'bg-gray-200'}`}>
              <MapPin size={18} className={enabled ? 'text-green-600' : 'text-gray-400'} />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">
                {enabled ? 'Customers must be at the restaurant' : 'QR ordering from anywhere is allowed'}
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                {enabled
                  ? 'QR (dine-in) orders are blocked when the customer is outside the radius — stops QR photos being reused from home'
                  : 'Location checks are disabled (not recommended)'}
              </p>
            </div>
          </div>

          <button
            onClick={handleToggle}
            disabled={saving}
            className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: enabled ? '#22c55e' : '#d1d5db' }}
            aria-label="Toggle QR location requirement"
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {enabled && (
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 p-4 rounded-xl bg-white border border-gray-100">
            <div className="flex-1 space-y-1.5">
              <label className="text-xs font-semibold text-gray-600">
                Allowed radius (meters)
              </label>
              <Input
                type="number"
                min={50}
                max={50000}
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
                placeholder="Empty = default (500 m restaurants / 1500 m hotels)"
                className="h-10 text-sm rounded-xl border-gray-200"
              />
            </div>
            <button
              onClick={handleSaveRadius}
              disabled={saving}
              className="h-10 px-5 rounded-xl text-sm font-bold text-white bg-[#513012] hover:bg-[#7a4820] disabled:opacity-50 transition-colors"
            >
              {saving ? 'Saving…' : 'Save radius'}
            </button>
          </div>
        )}

        {!hasCoords && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl text-xs bg-amber-50 border border-amber-200 text-amber-800">
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
            <span>
              No latitude/longitude saved for this restaurant — location checks are automatically
              skipped until you add coordinates to your restaurant profile.
            </span>
          </div>
        )}

        {success && (
          <div className="flex items-center gap-2 text-xs font-semibold text-green-700">
            <CheckCircle2 size={15} /> {success}
          </div>
        )}
        {error && <p className="text-xs font-medium text-red-600">{error}</p>}
      </CardContent>
    </Card>
  );
}