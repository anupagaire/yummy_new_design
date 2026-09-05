'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch } from '@/lib/api';
import { useRequirePermission } from '@/hooks/usePermission';
import { Download, QrCode, RefreshCw, RotateCcw, AlertTriangle, X, Table2, Trash2, Power } from 'lucide-react';
import QRCode from 'react-qr-code';
import SubscriptionGuard from '@/components/restaurant-admin/SubscriptionGuard';
import { useAuth } from '@/context/AuthContext';
const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://yummynepal.com';
// Print-poster canvas size for generated QR images (px).
import Swal from 'sweetalert2';

const QR_POSTER_W = 600;
const QR_POSTER_H = 840;
import { Skeleton } from '@/components/ui/skeleton'
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
interface DineLocation {
  id: number;
  restaurant: number;
  label: string;
  is_active: boolean;
  created_on: string;
  updated_on: string;
}

interface DineLocationUsage {
  venue_type: 'restaurant' | 'hotel';
  limit: number | null;
  used: number;
  remaining: number | null;
}
interface MenuToken {
  id: number;
  restaurant: number;
  raw_token?: string;
  menu_url?: string;
  table_number?: string | number | null;
  room_number?: string | null;
  photos: { id: number; photo_url: string; alt?: string }[];

  is_active: boolean;
  expires_at: string | null;
  created_on: string;
}


type TabKey = 'restaurant' | 'table';

function GenerateConfirmDialog({
  tokenCount,
  tableLabel,
  onConfirm,
  onCancel,
}: {
  tokenCount: number;
  tableLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <div
        className="fixed inset-0 z-50"
        style={{ background: 'rgba(30,15,2,0.6)', backdropFilter: 'blur(3px)' }}
        onClick={onCancel}
      />
      <div
        className="fixed z-50 rounded-2xl shadow-2xl p-6 w-full max-w-sm"
        style={{
          background: '#fffdf8',
          border: '1px solid rgba(184,147,106,0.3)',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      >
        <button
          onClick={onCancel}
          className="absolute top-4 right-4"
          style={{ color: '#9a7458', background: 'none', border: 'none', cursor: 'pointer' }}
        >
          <X size={18} />
        </button>
        <div className="flex justify-center mb-4">
          <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: '#fff3cd' }}>
            <AlertTriangle size={28} style={{ color: '#b8860b' }} />
          </div>
        </div>
        <h2 className="text-center font-bold text-xl mb-2" style={{ color: '#513012', fontFamily: 'Georgia, serif' }}>
          {tableLabel ? `Generate QR for ${tableLabel}?` : 'Generate New QR Code?'}
        </h2>
        <div className="flex items-center gap-2 my-3">
          <div className="h-px flex-1" style={{ background: 'rgba(184,147,106,0.3)' }} />
          <span style={{ color: '#b8936a', fontSize: 12 }}>⚠️</span>
          <div className="h-px flex-1" style={{ background: 'rgba(184,147,106,0.3)' }} />
        </div>
        <div
          className="rounded-xl p-4 mb-5 text-sm text-center space-y-2"
          style={{ background: '#fef9ec', border: '1px solid rgba(184,147,106,0.25)', color: '#7a5c3a' }}
        >
          {tableLabel ? (
            <p>
              This will create a new QR code for{' '}
              <strong style={{ color: '#513012' }}>{tableLabel}</strong>. If this table already has a
              printed QR, <strong style={{ color: '#c0392b' }}>you must reprint and replace it</strong> at the table.
            </p>
          ) : tokenCount > 0 ? (
            <>
              <p>
                You already have{' '}
                <strong style={{ color: '#513012' }}>{tokenCount} QR code{tokenCount > 1 ? 's' : ''}</strong>.
              </p>
              <p>
                So if you generate QR{' '}
                <strong style={{ color: '#c0392b' }}>you must print QR again at </strong> all table.
              </p>
            </>
          ) : (
            <p>This will generate new QR.</p>
          )}
        </div>
        <div
          className="rounded-xl p-3 mb-5 text-xs"
          style={{ background: '#fdf0f0', border: '1px solid rgba(192,57,43,0.2)', color: '#922b21' }}
        >
          <p className="font-bold mb-1">📋 Remember:</p>
          <ul className="space-y-1 list-disc list-inside">
            <li>{tableLabel ? `Replace the QR printed at ${tableLabel} if you click generate` : 'Replace QR at all table if you click generate'}</li>
          </ul>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl font-semibold text-sm"
            style={{ background: 'transparent', border: '1.5px solid rgba(184,147,106,0.5)', color: '#9a7458', cursor: 'pointer' }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-3 rounded-xl font-bold text-sm"
            style={{ background: '#513012', color: '#fdf6ec', border: 'none', cursor: 'pointer' }}
          >
            Ok, Generate!
          </button>
        </div>
      </div>
    </>
  );
}

/**
 * Reusable confirmation dialog — replaces native `confirm()` with a
 * professional, branded modal that matches the app's design system.
 */
function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'info';
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const accentColor = variant === 'danger' ? '#dc2626' : variant === 'warning' ? '#b45309' : '#15803d';
  const bgColor = variant === 'danger' ? '#fdf0f0' : variant === 'warning' ? '#fef9ec' : '#f0faf4';
  const textColor = variant === 'danger' ? '#922b21' : variant === 'warning' ? '#7a5c3a' : '#166534';
  return (
    <>
      <div
        className="fixed inset-0 z-50"
        style={{ background: 'rgba(30,15,2,0.6)', backdropFilter: 'blur(3px)' }}
        onClick={onCancel}
      />
      <div
        className="fixed z-50 rounded-2xl shadow-2xl p-6 w-full max-w-sm"
        style={{
          background: '#fffdf8',
          border: '1px solid rgba(184,147,106,0.3)',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      >
        <button
          onClick={onCancel}
          className="absolute top-4 right-4"
          style={{ color: '#9a7458', background: 'none', border: 'none', cursor: 'pointer' }}
        >
          <X size={18} />
        </button>
        <div className="flex justify-center mb-4">
          <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: bgColor }}>
            <AlertTriangle size={28} style={{ color: accentColor }} />
          </div>
        </div>
        <h2
          className="text-center font-bold text-xl mb-2"
          style={{ color: '#513012', fontFamily: 'Georgia, serif' }}
        >
          {title}
        </h2>
        <div className="flex items-center gap-2 my-3">
          <div className="h-px flex-1" style={{ background: 'rgba(184,147,106,0.3)' }} />
          <span style={{ color: '#b8936a', fontSize: 12 }}>⚠️</span>
          <div className="h-px flex-1" style={{ background: 'rgba(184,147,106,0.3)' }} />
        </div>
        <div
          className="rounded-xl p-4 mb-5 text-sm text-center"
          style={{ background: bgColor, border: `1px solid ${accentColor}30`, color: textColor }}
        >
          <p>{message}</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-3 rounded-xl font-semibold text-sm"
            style={{ background: 'transparent', border: '1.5px solid rgba(184,147,106,0.5)', color: '#9a7458', cursor: 'pointer' }}
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-3 rounded-xl font-bold text-sm"
            style={{ background: accentColor, color: '#fff', border: 'none', cursor: 'pointer' }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}

function ModeSelectionScreen({ onSelect, isHotel }: { onSelect: (mode: 'table' | 'restaurant') => void; isHotel: boolean }) {
    return (
    <Card className="border-accent">
      <CardHeader>
        <CardTitle className="text-lg" style={{ color: '#513012' }}>
          How do you want to generate QR codes?
        </CardTitle>
        <p className="text-sm text-gray-600 mt-1">
          Choose one — you can change this anytime from &quot;Change QR type&quot;.
        </p>
      </CardHeader>
      <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          onClick={() => onSelect('restaurant')}
          className="text-left rounded-2xl p-5 transition-all hover:shadow-md"
          style={{ border: '1.5px solid rgba(184,147,106,0.4)', background: '#fffdf8', cursor: 'pointer' }}
        >
          <div className="w-12 h-12 rounded-full flex items-center justify-center mb-3" style={{ background: '#f4ead9' }}>
            <QrCode className="h-6 w-6" style={{ color: '#513012' }} />
          </div>
          <h3 className="font-bold text-base mb-1" style={{ color: '#513012', fontFamily: 'Georgia, serif' }}>
            One QR for whole restaurant
          </h3>
          <p className="text-sm text-gray-600">
            A single QR code that works on every table. Simple to print and manage.
          </p>
        </button>

      <button
          onClick={() => onSelect('table')}
          className="text-left rounded-2xl p-5 transition-all hover:shadow-md"
          style={{ border: '1.5px solid rgba(184,147,106,0.4)', background: '#fffdf8', cursor: 'pointer' }}
        >
          <div className="w-12 h-12 rounded-full flex items-center justify-center mb-3" style={{ background: '#f4ead9' }}>
            <Table2 className="h-6 w-6" style={{ color: '#513012' }} />
          </div>
          <h3 className="font-bold text-base mb-1" style={{ color: '#513012', fontFamily: 'Georgia, serif' }}>
            Separate QR per {isHotel ? 'room' : 'table'}
          </h3>
          <p className="text-sm text-gray-600">
            Each {isHotel ? 'room' : 'table'} gets its own QR, so orders auto-tag with the {isHotel ? 'room' : 'table'} number.
          </p>
        </button>
      </CardContent>
    </Card>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

const LOCAL_TABLE_QRS_KEY = (restaurantId: number) => `local_table_qrs_${restaurantId}`;
// NEW: persists the admin's chosen QR mode ('table' | 'restaurant') per restaurant.
const LOCAL_QR_MODE_KEY = (restaurantId: number) => `qr_mode_${restaurantId}`;

export default function QRMenuPage() {
  const [restaurantId, setRestaurantId] = useState<number | null>(null);
  const [restaurantName, setRestaurantName] = useState<string>('');
  const [tokens, setTokens] = useState<MenuToken[]>([]);
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showConfirm, setShowConfirm] = useState(false);
const [restaurant, setRestaurant] = useState<{
  id: number;
  name?: string;
  venue_type: 'restaurant' | 'hotel';
  table_count: number | null;
  room_count: number | null;
  photos?: { id?: number; photo_url?: string; purpose?: string }[];
} | null>(null);

  const isHotel = restaurant?.venue_type === 'hotel';
  const locationLabel = isHotel ? 'room' : 'table';
  const locationLabelPlural = isHotel ? 'rooms' : 'tables';
  const locationLabelCap = isHotel ? 'Room' : 'Table';

const [activeTab, setActiveTab] = useState<TabKey>('restaurant');
  const [tableNumberInput, setTableNumberInput] = useState(''); // single add input (label text)
  const [bulkInput, setBulkInput] = useState(''); // comma/newline separated bulk labels
  const [showTableConfirm, setShowTableConfirm] = useState(false);
  const [bulkAddForRestaurant, setBulkAddForRestaurant] = useState(false);
  const [generatingTable, setGeneratingTable] = useState(false);
  const [dineLocations, setDineLocations] = useState<DineLocation[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [usage, setUsage] = useState<DineLocationUsage | null>(null);
  const [addingLocation, setAddingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [refreshingImage, setRefreshingImage] = useState(false);
  const [deletingTokenId, setDeletingTokenId] = useState<number | null>(null);
  const [activatingTokenId, setActivatingTokenId] = useState<number | null>(null);
  const [deactivatingTokenId, setDeactivatingTokenId] = useState<number | null>(null);
  const [togglingLocationId, setTogglingLocationId] = useState<number | null>(null);

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'info';
    onConfirm: () => void;
  } | null>(null);
  const [qrError, setQrError] = useState('');

  // Auto-clear qrError after 5 seconds
  useEffect(() => {
    if (!qrError) return;
    const timer = setTimeout(() => setQrError(''), 5000);
    return () => clearTimeout(timer);
  }, [qrError]);

  // ── NEW: which QR mode the admin has chosen for this restaurant ──
  const [qrMode, setQrMode] = useState<'table' | 'restaurant' | null>(null);
const [qrPhotoMap, setQrPhotoMap] = useState<Record<string, string>>({});


// // Harek dine location ko QR photo fetch
// useEffect(() => {
//   if (!baseToken?.id || dineLocations.length === 0) return;
//   (async () => {
//     const entries: Record<string, string> = {};
//     for (const loc of dineLocations) {
//       const type = getQrType(`${locationLabelCap} ${loc.label}`);
//       const url = await fetchQrPhoto(baseToken.id, type);
//       if (url) entries[type] = url;
//     }
//     setQrPhotoMap((prev) => ({ ...prev, ...entries }));
//   })();
// }, [baseToken?.id, dineLocations]);
  const { profile } = useAuth();

  useRequirePermission('menuSettings');

  useEffect(() => {
    if (profile?.restaurant) setRestaurantId(profile.restaurant);
  }, [profile]);
const fetchRestaurant = async (id: number) => {
  try {
    const res = await apiFetch(`/api/v1/restaurant/${id}/`);
    const data = await res.json();
    setRestaurant(data);
    if (data?.name) setRestaurantName(data.name);
  } catch (err) {
    console.error('Failed to fetch restaurant', err);
  }
};

const fetchDineLocations = async () => {
  setLocationsLoading(true);
  try {
    const all: DineLocation[] = [];
    let url: string | null = '/api/v1/dine-locations/?page_size=100&ordering=label';
    let pages = 0;
    while (url && pages < 20) {
      const res = await apiFetch(url);
      if (!res.ok) { setDineLocations([]); return; }
      const data = await res.json();
      all.push(...(Array.isArray(data) ? data : data.results ?? []));
      if (!data || Array.isArray(data) || !data.next) break;
      try {
        const nextUrl = new URL(data.next);
        url = nextUrl.pathname + nextUrl.search;
      } catch {
        url = null;
      }
      pages += 1;
    }
    // Keep inactive labels too, so admins can re-activate them from the card
    // (deactivating only blocks new orders — it doesn't remove the QR).
    setDineLocations(all);
  } catch {
    setDineLocations([]);
  } finally {
    setLocationsLoading(false);
  }
};

const fetchUsage = async () => {
  try {
    const res = await apiFetch('/api/v1/dine-locations/usage/');
    if (!res.ok) return;
    const data = await res.json();
    setUsage(data);
  } catch {}
};
 const fetchTokens = async () => {
  try {
    const res = await apiFetch('/api/v1/menu-tokens/my_tokens/');
    if (!res.ok) {
      setTokens([]);
      return;
    }
    const data = await res.json();
    const list: MenuToken[] = Array.isArray(data) ? data : data.results ?? [];

    const parsedList = list.map((t) => {
      if (t.table_number != null || t.room_number != null) return t; // already cha vane skip
      try {
        const url = new URL(t.menu_url || '');
        const tn = url.searchParams.get('table_number');
        const rn = url.searchParams.get('room_number');
        if (tn) return { ...t, table_number: tn };
        if (rn) return { ...t, room_number: rn };
        return t;
      } catch {
        return t;
      }
    });

    setTokens(parsedList);
  } catch (err) {
    setTokens([]);
  } finally {
    setLoading(false);
  }
};

useEffect(() => {
  if (restaurantId !== null) {
    fetchTokens();
    fetchRestaurant(restaurantId);
    fetchDineLocations();
    fetchUsage();
    const savedMode = localStorage.getItem(LOCAL_QR_MODE_KEY(restaurantId));
    if (savedMode === 'table' || savedMode === 'restaurant') {
      setQrMode(savedMode);
      setActiveTab(savedMode);
    }
  } else {
    setLoading(false);
  }
}, [restaurantId]);
// Restaurant token = euta matra base token (sabai table le reuse garने)
const restaurantTokens = tokens; // sabai token nai restaurant-level ho, ahile euटै हुन्छ
const baseToken = tokens[0]; // euта matra token
// Labels come from the dine-locations whitelist now, not from a sequential count
const savedLabels = dineLocations.map(l => l.label);

const getMenuUrl = (tokenItem: MenuToken): string | null => {
  if (tokenItem.raw_token) {
    return `${BASE_URL}/menu/${restaurantId}?token=${tokenItem.raw_token}`;
  }
  const saved = localStorage.getItem(`qr_token_url_${tokenItem.id}`);
  if (saved) return saved;
  if (tokenItem.menu_url) return tokenItem.menu_url;
  // The real token only exists in the saved QR photo (and localStorage at
  // generation time) — never mint a QR with the DB id as the token, which
  // produces a broken link like /menu/<restaurantId>?token=<tokenId>.
  return null;
};
  const handleGenerateClick = () => {
    setShowConfirm(true);
  };

  const handleConfirmedGenerate = async () => {
    setShowConfirm(false);
    if (!restaurantId) return;
    setGenerating(true);
    try {
      const token = await generateBaseToken();
      if (token) await fetchTokens();
    } catch {
      setQrError('Failed to generate QR token. Please try again.');
    } finally {
      setGenerating(false);
    }
  };
// const handleConfirmedGenerate = async () => {
//     setShowConfirm(false);
//     if (!restaurantId) return;
//     setGenerating(true);
//     try {

  // ── Get (or create) the single restaurant token that all table QRs reuse ──
  // Single-flight: parallel callers (e.g. bulk QR generation) share one token
  // creation instead of each minting a new token.
  const baseTokenPromiseRef = useRef<Promise<MenuToken | null> | null>(null);
  const getOrCreateBaseToken = async (): Promise<MenuToken | null> => {
    if (tokens.length > 0) return tokens[0];
    if (!baseTokenPromiseRef.current) {
      baseTokenPromiseRef.current = generateBaseToken().finally(() => {
        baseTokenPromiseRef.current = null;
      });
    }
    return baseTokenPromiseRef.current;
  };

  const generateBaseToken = async (): Promise<MenuToken | null> => {
    if (!restaurantId) { setQrError('Restaurant not loaded yet.'); return null; }
    const res = await apiFetch('/api/v1/menu-tokens/generate_token/', {
      method: 'POST',
      body: JSON.stringify({ restaurant_id: restaurantId }),
    });

    if (!res.ok) {
      let message = '';
      try {
        const errData = await res.json();
        message = errData?.detail || errData?.message || errData?.error || '';
      } catch {}
      if (!message) {
        if (res.status === 402) message = "You've reached your plan's QR code limit. Upgrade your plan to generate more QR codes.";
        else if (res.status === 401 || res.status === 403) message = "You don't have permission to generate a QR code for this restaurant.";
        else message = 'Failed to generate QR code. Please try again.';
      }
      setQrError(message);
      return null;
    }

    const newToken: MenuToken = await res.json();
    const frontendMenuUrl = `${BASE_URL}/menu/${restaurantId}?token=${newToken.raw_token}`;
    localStorage.setItem(`qr_token_url_${newToken.id}`, frontendMenuUrl);

    setTokens((prev) => [...prev, newToken]);

    // Try to save the QR poster image with one retry.
    // The SVG→canvas→upload pipeline can be flaky on first attempt.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await saveQRImageForToken({ ...newToken, menu_url: frontendMenuUrl }, false);
        break; // success
      } catch (err) {
        console.warn(`QR poster upload attempt ${attempt + 1} failed:`, err);
        if (attempt === 0) {
          // Wait 500ms before retry — DOM may need a moment to settle
          await new Promise((r) => setTimeout(r, 500));
        } else {
          setQrError('QR code created, but the poster image failed to upload. Click Refresh QR Image to retry.');
        }
      }
    }
    return newToken;
  };

const handleTableGenerateClick = () => {
    if (!tableNumberInput.trim()) {
      setQrError(`Please enter a ${locationLabel} label.`);
      return;
    }
    handleAddSingleLocation();
  };

  // ── NEW: mode selection / change handlers ──
  const handleSelectMode = (mode: 'table' | 'restaurant') => {
    if (restaurantId === null) return;
    localStorage.setItem(LOCAL_QR_MODE_KEY(restaurantId), mode);
    setQrMode(mode);
    setActiveTab(mode);
  };

  const handleChangeMode = () => {
    if (restaurantId === null) return;
    localStorage.removeItem(LOCAL_QR_MODE_KEY(restaurantId));
    setQrMode(null);
  };

 const generateQRForLabel = async (label: string) => {
  const base = await getOrCreateBaseToken();
  if (!base) { setQrError('Could not create QR code. Please try again.'); return; }
  const baseMenuUrl = getMenuUrl(base);
  if (!baseMenuUrl) {
    throw new Error('QR menu URL not available. Please regenerate the restaurant QR code first.');
  }
  const urlParam = isHotel ? 'room_number' : 'table_number';
  const menuUrl = `${baseMenuUrl}&${urlParam}=${encodeURIComponent(label)}`;
  await saveQRImageForToken(
    { ...base, menu_url: menuUrl },
    false,
    `${locationLabelCap} ${label}`
  );
};


const extractApiError = (data: unknown): string => {
  if (!data || typeof data !== 'object') return '';
  const d = (data as { data?: unknown }).data ?? data;
  if (!d || typeof d !== 'object') return '';
  const obj = d as Record<string, unknown>;
  for (const key of ['detail', 'message', 'error', 'non_field_errors']) {
    const v = obj[key];
    if (typeof v === 'string' && v.trim()) return v;
    if (Array.isArray(v) && typeof v[0] === 'string' && v[0].trim()) return v[0];
  }
  // DRF field errors: {field: "msg"} or {field: ["msg"]}
  for (const v of Object.values(obj)) {
    if (typeof v === 'string' && v.trim()) return v;
    if (Array.isArray(v) && typeof v[0] === 'string' && v[0].trim()) return v[0];
  }
  return '';
};

// Extract an error message from a response body string (already read once).
// Never dumps raw HTML into the UI.
const extractErrorFromBody = (body: string, fallback: string): string => {
  let data: unknown = null;
  try {
    data = JSON.parse(body);
  } catch { /* non-JSON body */ }
  const msg = extractApiError(data);
  if (msg) return msg;
  if (/<[a-z][\s\S]*>/i.test(body)) return fallback;
  return body.trim() || fallback;
};

// Bulk add labels (e.g. "1,2,3" or "100A, 100B, VIP-1")
const handleBulkAddLocations = async () => {
  setShowTableConfirm(false);
  if (!restaurantId || !bulkInput.trim()) return;

  const labels = bulkInput
    .split(/[\n,]/)
    .map(s => s.trim())
    .filter(Boolean);

  if (labels.length === 0) return;

  setGeneratingTable(true);
  setLocationError('');
  try {
    const res = await apiFetch('/api/v1/dine-locations/bulk-create/', {
      method: 'POST',
      body: JSON.stringify({ labels }),
    });
    const body = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(body) as Record<string, unknown>;
    } catch { /* non-JSON body */ }
    if (!res.ok) {
      throw new Error(extractErrorFromBody(body, `Failed to add ${locationLabelPlural}.`));
    }

    // Generate QR images only for the labels that were actually created, in
    // parallel — each render+upload is independent, so waiting sequentially
    // just adds latency. (Older backends don't return created_labels, so fall
    // back to the full location list, which is the previous behavior.)
    const createdLabels: string[] = Array.isArray(data.created_labels)
      ? (data.created_labels as string[])
      : ((data.locations as DineLocation[] | undefined) ?? []).map((l: DineLocation) => l.label);
    await Promise.all(createdLabels.map((label) => generateQRForLabel(label)));

    await fetchDineLocations();
    await fetchUsage();
    setBulkInput('');
    setTableNumberInput('');

    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const parts = (data.errors as unknown[]).map((e) => {
        if (e && typeof e === 'object') {
          return Object.entries(e as Record<string, unknown>)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ');
        }
        return String(e);
      });
      setLocationError(`Some labels were skipped: ${parts.join('; ')}`);
    }
  } catch (err) {
    console.error(err);
    setLocationError(err instanceof Error ? err.message : `Failed to add ${locationLabelPlural}. Please try again.`);
  } finally {
    setGeneratingTable(false);
  }
};
const getQrType = (altText?: string): string => {
  if (!altText) return 'qr'; // base/restaurant-wide QR
  return `qr-${altText.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;
};
// Add a single label
const handleAddSingleLocation = async () => {
  if (!restaurantId || !tableNumberInput.trim()) return;
  setAddingLocation(true);
  setLocationError('');
  try {
    const res = await apiFetch('/api/v1/dine-locations/', {
      method: 'POST',
      body: JSON.stringify({ label: tableNumberInput.trim(), is_active: true }),
    });
    const body = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(body) as Record<string, unknown>;
    } catch { /* non-JSON body */ }
    if (!res.ok) {
      throw new Error(extractErrorFromBody(body, `Failed to add ${locationLabel}.`));
    }
    await generateQRForLabel(String(data.label));
    await fetchDineLocations();
    await fetchUsage();
    setTableNumberInput('');
  } catch (err) {
    setLocationError(err instanceof Error ? err.message : `Failed to add ${locationLabel}.`);
  } finally {
    setAddingLocation(false);
  }
};

// Delete a label
const handleDeleteLocation = async (id: number) => {
  setConfirmDialog({
    title: `Remove ${locationLabelCap}?`,
    message: `This will permanently remove this ${locationLabel} and its QR code.`,
    confirmLabel: 'Yes, Remove',
    variant: 'danger',
    onConfirm: () => {
      setConfirmDialog(null);
      executeDeleteLocation(id);
    },
  });
};

const executeDeleteLocation = async (id: number) => {
  try {
    await apiFetch(`/api/v1/dine-locations/${id}/`, { method: 'DELETE' });
    await fetchDineLocations();
    await fetchUsage();
  } catch {
    setQrError(`Failed to remove ${locationLabel}.`);
  }
};

// Activate / deactivate a table or room label (blocks new orders when off)
const handleToggleLocationActive = async (location: DineLocation) => {
  const action = location.is_active ? 'Deactivate' : 'Activate';
  const hint = location.is_active
    ? `Customers scanning the QR at ${locationLabelCap} ${location.label} will no longer be able to place orders.`
    : `Customers will be able to place orders from ${locationLabelCap} ${location.label} again.`;
  setConfirmDialog({
    title: `${action} ${locationLabelCap} ${location.label}?`,
    message: hint,
    confirmLabel: `Yes, ${action}`,
    variant: location.is_active ? 'warning' : 'info',
    onConfirm: () => {
      setConfirmDialog(null);
      executeToggleLocationActive(location);
    },
  });
};

const executeToggleLocationActive = async (location: DineLocation) => {
  const action = location.is_active ? 'Deactivate' : 'Activate';
  setTogglingLocationId(location.id);
  try {
    const res = await apiFetch(`/api/v1/dine-locations/${location.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: !location.is_active }),
    });
    if (!res.ok) throw new Error(`Failed to ${action.toLowerCase()} ${locationLabel}.`);
    await fetchDineLocations();
    await fetchUsage();
  } catch (err) {
    setQrError(err instanceof Error ? err.message : `Failed to ${action.toLowerCase()} ${locationLabel}.`);
  } finally {
    setTogglingLocationId(null);
  }
};

// ── Add tables WITHOUT generating per-table QRs (for restaurant-wide QR mode) ──
const handleAddSingleLocationOnly = async () => {
  if (!restaurantId || !tableNumberInput.trim()) return;
  setAddingLocation(true);
  setLocationError('');
  try {
    const res = await apiFetch('/api/v1/dine-locations/', {
      method: 'POST',
      body: JSON.stringify({ label: tableNumberInput.trim(), is_active: true }),
    });
    const body = await res.text();
    if (!res.ok) {
      throw new Error(extractErrorFromBody(body, `Failed to add ${locationLabel}.`));
    }
    await fetchDineLocations();
    await fetchUsage();
    setTableNumberInput('');
  } catch (err) {
    setLocationError(err instanceof Error ? err.message : `Failed to add ${locationLabel}.`);
  } finally {
    setAddingLocation(false);
  }
};

const handleBulkAddLocationsOnly = async () => {
  setShowTableConfirm(false);
  if (!restaurantId || !bulkInput.trim()) return;
  const labels = bulkInput.split(/[\n,]/).map(s => s.trim()).filter(Boolean);
  if (labels.length === 0) return;
  setGeneratingTable(true);
  setLocationError('');
  try {
    const res = await apiFetch('/api/v1/dine-locations/bulk-create/', {
      method: 'POST',
      body: JSON.stringify({ labels }),
    });
    const body = await res.text();
    let data: Record<string, unknown> = {};
    try { data = JSON.parse(body) as Record<string, unknown>; } catch { /* non-JSON */ }
    if (!res.ok) {
      throw new Error(extractErrorFromBody(body, `Failed to add ${locationLabelPlural}.`));
    }
    await fetchDineLocations();
    await fetchUsage();
    setBulkInput('');
    setTableNumberInput('');
    if (Array.isArray(data.errors) && data.errors.length > 0) {
      const parts = (data.errors as unknown[]).map((e) => {
        if (e && typeof e === 'object') return Object.entries(e as Record<string, unknown>).map(([k, v]) => `${k}: ${v}`).join(', ');
        return String(e);
      });
      setLocationError(`Some labels were skipped: ${parts.join('; ')}`);
    }
  } catch (err) {
    setLocationError(err instanceof Error ? err.message : `Failed to add ${locationLabelPlural}. Please try again.`);
  } finally {
    setGeneratingTable(false);
  }
};

// in the alt text with the table number for identification. ──
// ── Print-poster QR drawing (shared by the saved photo & the live download fallback) ──
const logoCacheRef = useRef<Map<string, Promise<HTMLImageElement | null>>>(new Map());
const loadLogoImage = (): Promise<HTMLImageElement | null> => {
  const photo = (restaurant?.photos ?? []).find((p) => p.purpose === 'logo');
  let url = photo?.photo_url || null;
  if (!url) return Promise.resolve(null);
  if (!/^https?:\/\//i.test(url)) {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
    url = `${apiBase}${url.startsWith('/') ? '' : '/'}${url}`;
  }
  // Cache per URL so bulk QR generation downloads the logo only once.
  const cached = logoCacheRef.current.get(url);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  logoCacheRef.current.set(url, promise);
  return promise;
};

const drawQRPoster = (
  ctx: CanvasRenderingContext2D,
  qrImg: HTMLImageElement,
  opts: { name: string; tableLabel?: string; logo?: HTMLImageElement | null }
) => {
  const { name, tableLabel, logo } = opts;
  const W = QR_POSTER_W;
  const H = QR_POSTER_H;

  // Background + brand bars
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#513012';
  ctx.fillRect(0, 0, W, 12);
  ctx.fillRect(0, H - 12, W, 12);

  // Decorative corner icons
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.font = '26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🍴', 42, 48);
  ctx.fillText('🍴', W - 42, 48);
  ctx.fillText('🍴', 42, H - 46);
  ctx.fillText('🍴', W - 42, H - 46);
  ctx.restore();

  let y = 58; // vertical cursor

  // Table / room label — prominent on per-table QRs
  if (tableLabel) {
    ctx.font = 'bold 30px Georgia, serif';
    const pillW = ctx.measureText(tableLabel).width + 56;
    const pillH = 48;
    const pillX = (W - pillW) / 2;
    const pillY = y;
    ctx.shadowColor = 'rgba(81,48,18,0.25)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
    roundRect(ctx, pillX, pillY, pillW, pillH, 24);
    ctx.fillStyle = '#513012';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#fdf6ec';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tableLabel, W / 2, pillY + pillH / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    y += pillH + 16;
  }

  // Logo (circular) or initial-letter badge
  const r = tableLabel ? 34 : 46;
  const cx = W / 2;
  const cy = y + r;
  ctx.shadowColor = 'rgba(81,48,18,0.2)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#d4b896';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.clip();
  if (logo && logo.complete && logo.naturalWidth > 0) {
    const size = (r - 4) * 2;
    ctx.drawImage(logo, cx - size / 2, cy - size / 2, size, size);
  } else {
    ctx.fillStyle = '#b8936a';
    ctx.fillRect(cx - (r - 4), cy - (r - 4), (r - 4) * 2, (r - 4) * 2);
    ctx.fillStyle = '#fffdf6';
    ctx.font = `bold ${Math.round(r * 0.85)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((name.trim()[0] || '?').toUpperCase(), cx, cy + 1);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
  y = cy + r + (tableLabel ? 14 : 24);

  // Restaurant name — shrink to fit
  let fontSize = tableLabel ? 24 : 30;
  ctx.font = `bold ${fontSize}px Georgia, serif`;
  while (ctx.measureText(name).width > 520 && fontSize > 16) {
    fontSize -= 1;
    ctx.font = `bold ${fontSize}px Georgia, serif`;
  }
  ctx.fillStyle = '#513012';
  ctx.textAlign = 'center';
  ctx.fillText(name, W / 2, y);
  y += 26;

  // Divider + scan instruction
  ctx.strokeStyle = '#d4b896';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(90, y);
  ctx.lineTo(W - 90, y);
  ctx.stroke();
  y += 24;
  ctx.fillStyle = '#7a5c3a';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('📱 Scan to view menu', W / 2, y);
  y += 42;

  // QR in a white rounded box
  const QR_SIZE = 360;
  const boxX = (W - QR_SIZE - 32) / 2;
  const boxY = y;
  roundRect(ctx, boxX, boxY, QR_SIZE + 32, QR_SIZE + 32, 18);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(81,48,18,0.15)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 4;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#d4b896';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.drawImage(qrImg, boxX + 16, boxY + 16, QR_SIZE, QR_SIZE);
  y = boxY + QR_SIZE + 32 + 42;

  // Footer
  ctx.strokeStyle = '#d4b896';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(60, y);
  ctx.lineTo(W - 60, y);
  ctx.stroke();
  y += 30;
  ctx.fillStyle = '#513012';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Powered by YummyNepal', W / 2, y);
  y += 22;
  ctx.fillStyle = '#9a7458';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('yummynepal.com', W / 2, y);
};

 const saveQRImageForToken = async (
  token: MenuToken,
  _unused = true,
  altText?: string,
  replaceExisting = false
): Promise<void> => {
  return new Promise((resolve, reject) => {
    const menuUrl = token.menu_url;
    if (!menuUrl) {
      resolve();
      return;
    }
    const CANVAS_SIZE = 400;
    const tempDiv = document.createElement('div');
    tempDiv.style.position = 'fixed';
    tempDiv.style.left = '-9999px';
    tempDiv.style.top = '-9999px';
    document.body.appendChild(tempDiv);

    const root = createRoot(tempDiv);
    // flushSync renders the QR synchronously so the SVG is readable immediately
    // — no artificial 100ms delay before drawing the poster.
    flushSync(() => {
      root.render(<QRCode value={menuUrl} size={CANVAS_SIZE} bgColor="#ffffff" fgColor="#000000" />);
    });

    const svgNode = tempDiv.querySelector('svg');
    if (!svgNode) {
      root.unmount();
      document.body.removeChild(tempDiv);
      resolve();
      return;
    }
    const svgData = new XMLSerializer().serializeToString(svgNode);
      // Use a data URL instead of blob URL to avoid tainted-canvas CORS issues.
      const svgDataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData);
      const canvas = document.createElement('canvas');
      canvas.width = QR_POSTER_W;
      canvas.height = QR_POSTER_H;
      const ctx = canvas.getContext('2d')!;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = async () => {
        try {
          const logo = await loadLogoImage();
          drawQRPoster(ctx, img, {
            name: restaurantName || 'Restaurant Menu',
            tableLabel: altText,
            logo,
          });
        } catch (drawErr) {
          console.error('QR poster draw error:', drawErr);
        }
        root.unmount();
        document.body.removeChild(tempDiv);

        canvas.toBlob(async (blob) => {
          if (!blob) {
            console.error('QR poster: canvas.toBlob returned null');
            reject(new Error('Failed to render QR poster image.'));
            return;
          }
          try {
            const formData = new FormData();
            formData.append('object_id', String(token.id));
            formData.append('type', 'qr');
            formData.append('photo', blob, `qr-${token.id}-${altText || 'main'}.png`);
            formData.append('purpose', getQrType(altText));
            formData.append('alt', altText || `QR Token #${token.id}`);
            let res: Response;
            if (replaceExisting) {
              const existing = await fetchQrPhotoRecord(token.id, getQrType(altText));
              res = existing?.id != null
                ? await apiFetch(`/api/v1/photo/${existing.id}/`, { method: 'PATCH', body: formData })
                : await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });
            } else {
              res = await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });
            }
            if (!res.ok) {
              // Surface failures loudly instead of silently dropping the poster.
              // A token whose poster never saved has no recoverable raw token, so
              // it can never be reprinted — leaving the restaurant with only dead QRs.
              let msg = '';
              try {
                const body = await res.text();
                try {
                  const d = JSON.parse(body);
                  msg = d?.detail || d?.message || d?.error || '';
                } catch { msg = /<[a-z][\s\S]*>/i.test(body) ? '' : body.trim(); }
              } catch {}
              throw new Error(msg || `Failed to save the QR image (HTTP ${res.status}). Please try again.`);
            }
          } catch (e) {
            console.warn('QR photo upload error:', e);
            reject(e instanceof Error ? e : new Error('Failed to save the QR image.'));
            return;
          }
          resolve();
        }, 'image/png');
      };
      img.onerror = () => {
        console.error('QR poster: failed to load SVG as image');
        root.unmount();
        document.body.removeChild(tempDiv);
        reject(new Error('Failed to render QR poster image.'));
      };
      img.src = svgDataUrl;
  });
};

const fetchQrPhotoRecord = async (
  tokenId: number,
  type: string
): Promise<{ id: number; photo_url: string } | null> => {
  try {
    // 'type' here is the QR purpose ('qr' | 'qr-table-1' | ...). The backend's
    // model-type filter is always 'qr' (MenuToken); purpose narrows the result
    // so each table's poster is fetched independently.
    const res = await apiFetch(`/api/v1/photo/?type=qr&object_id=${tokenId}&purpose=${encodeURIComponent(type)}`);
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data) ? data : data.results ?? [];
    return list[0] ?? null;
  } catch {
    return null;
  }
};

const fetchQrPhoto = async (tokenId: number, type: string): Promise<string | null> => {
  const rec = await fetchQrPhotoRecord(tokenId, type);
  return rec?.photo_url ?? null;
};
// ✅ Yaha ab safe cha — baseToken, getQrType sabai maathi already declare vaisakeko cha
useEffect(() => {
  if (tokens.length === 0) return;
  // Load the saved poster for EVERY token — not just the newest — so an older
  // (inactive) token's printed QR stays visible on its card and the admin can
  // re-activate it without reprinting.
  tokens.forEach((t) => {
    fetchQrPhoto(t.id, 'qr').then((url) => {
      if (url) {
        setQrPhotoMap((prev) => ({ ...prev, [`base-${t.id}`]: url }));
      }
    });
  });
}, [tokens]);

// Auto-generate missing posters once restaurantName is loaded.
// Tokens created when restaurantName was empty won't have a poster —
// this effect retries generation after a short delay to let the DOM settle.
useEffect(() => {
  if (!restaurantName || tokens.length === 0) return;
  tokens.forEach((t) => {
    if (qrPhotoMap[`base-${t.id}`]) return; // already has poster
    const menuUrl = t.menu_url || getMenuUrl(t);
    if (!menuUrl) return;
    // Wait 1s for DOM to be fully ready, then try generating the poster
    const timer = setTimeout(() => {
      saveQRImageForToken({ ...t, menu_url: menuUrl }, false, undefined, true)
        .then(() => fetchQrPhoto(t.id, 'qr'))
        .then((newUrl) => {
          if (newUrl) setQrPhotoMap((prev) => ({ ...prev, [`base-${t.id}`]: newUrl }));
        })
        .catch(() => { /* will show raw QR as fallback — user can click Refresh */ });
    }, 1000);
    return () => clearTimeout(timer);
  });
}, [tokens, restaurantName]);

// Fetch all table/room QR photos in parallel (one HTTP round-trip, not N
// sequential). A cancelled flag drops stale results if the list changes
// mid-flight, and types already loaded are skipped so re-renders don't refetch.
const qrPhotoMapRef = useRef<Record<string, string>>(qrPhotoMap);
useEffect(() => {
  qrPhotoMapRef.current = qrPhotoMap;
}, [qrPhotoMap]);

useEffect(() => {
  if (!baseToken?.id || dineLocations.length === 0) return;
  let cancelled = false;
  (async () => {
    const entries: Record<string, string> = {};
    await Promise.all(
      dineLocations.map(async (loc) => {
        const type = getQrType(`${locationLabelCap} ${loc.label}`);
        if (qrPhotoMapRef.current[type]) return; // already loaded
        const url = await fetchQrPhoto(baseToken.id, type);
        if (url && !cancelled) entries[type] = url;
      })
    );
    if (!cancelled) setQrPhotoMap((prev) => ({ ...prev, ...entries }));
  })();
  return () => {
    cancelled = true;
  };
}, [baseToken?.id, dineLocations]);
// Download the server-saved QR image. Returns false when the fetch fails —
// most often the image host blocks cross-origin reads (CORS) — so the caller
// can fall back to rendering the QR locally from the on-page SVG instead.
const downloadImage = async (url: string, filename: string): Promise<boolean> => {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`Saved QR image fetch failed (HTTP ${res.status}), falling back to local render.`);
      return false;
    }
    const blob = await res.blob();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(link.href);
    return true;
  } catch (err) {
    console.warn('Saved QR image fetch blocked (likely CORS), falling back to local render:', err);
    return false;
  }
};


const downloadQR = (svgElementId: string, filename: string, tableNumber?: string | number) => {
    const svgEl = document.getElementById(svgElementId) as SVGSVGElement | null;
    if (!svgEl) return;

    const tableLabel = tableNumber != null ? `${locationLabelCap} ${tableNumber}` : undefined;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    // Use data URL to avoid tainted-canvas CORS issues
    const svgDataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData);

    const canvas = document.createElement('canvas');
    canvas.width = QR_POSTER_W;
    canvas.height = QR_POSTER_H;
    const ctx = canvas.getContext('2d')!;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      const logo = await loadLogoImage();
      drawQRPoster(ctx, img, {
        name: restaurantName || 'Restaurant Menu',
        tableLabel,
        logo,
      });

      const link = document.createElement('a');
      link.download = filename;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = svgDataUrl;
  };

// Permanently delete an (inactive) QR token, its saved QR photo, and local state.
const handleDeleteToken = async (token: MenuToken) => {
  setConfirmDialog({
    title: 'Delete QR Code?',
    message: 'Any printed copies of this QR will stop working permanently. This cannot be undone.',
    confirmLabel: 'Yes, Delete',
    variant: 'danger',
    onConfirm: () => {
      setConfirmDialog(null);
      executeDeleteToken(token);
    },
  });
};

const executeDeleteToken = async (token: MenuToken) => {
  setDeletingTokenId(token.id);
  try {
    const res = await apiFetch(`/api/v1/menu-tokens/${token.id}/`, { method: 'DELETE' });
    if (!res.ok) {
      let msg = '';
      try {
        const body = await res.text();
        try {
          const d = JSON.parse(body);
          msg = d?.detail || d?.message || d?.error || '';
        } catch {
          // Non-JSON body (e.g. a server error page) — never dump raw HTML.
          msg = /<[a-z][\s\S]*>/i.test(body) ? '' : body.trim();
        }
      } catch {}
      throw new Error(msg || `Failed to delete QR code (HTTP ${res.status}).`);
    }

    // Best-effort: remove the saved QR photo so no orphaned image remains.
    try {
      const rec = await fetchQrPhotoRecord(token.id, 'qr');
      if (rec?.id != null) {
        await apiFetch(`/api/v1/photo/${rec.id}/`, { method: 'DELETE' });
      }
    } catch { /* best effort */ }

    localStorage.removeItem(`qr_token_url_${token.id}`);
    setTokens((prev) => prev.filter((t) => t.id !== token.id));
    setQrPhotoMap((prev) => {
      const next = { ...prev };
      delete next[`base-${token.id}`];
      return next;
    });
  } catch (err) {
    setQrError(err instanceof Error ? err.message : 'Failed to delete QR code.');
  } finally {
    setDeletingTokenId(null);
  }
};

// Switch back to an already-printed QR: makes this token active again and
// deactivates the current one (only one token can be active per restaurant).
const handleActivateToken = async (token: MenuToken) => {
  setConfirmDialog({
    title: 'Activate This QR?',
    message: 'The currently active QR will stop working. This QR will become active again — any printed copies will work once more.',
    confirmLabel: 'Yes, Activate',
    variant: 'info',
    onConfirm: () => {
      setConfirmDialog(null);
      executeActivateToken(token);
    },
  });
};

const executeActivateToken = async (token: MenuToken) => {
  setActivatingTokenId(token.id);
  try {
    const res = await apiFetch(`/api/v1/menu-tokens/${token.id}/activate/`, { method: 'POST' });
    if (!res.ok) {
      let msg = '';
      try {
        const body = await res.text();
        try {
          const d = JSON.parse(body);
          msg = d?.detail || d?.message || d?.error || '';
        } catch {
          msg = /<[a-z][\s\S]*>/i.test(body) ? '' : body.trim();
        }
      } catch {}
      throw new Error(msg || `Failed to activate QR code (HTTP ${res.status}).`);
    }
    await fetchTokens();
  } catch (err) {
    setQrError(err instanceof Error ? err.message : 'Failed to activate QR code.');
  } finally {
    setActivatingTokenId(null);
  }
};

// Deactivate an active QR token so it can be deleted.
const handleDeactivateToken = async (token: MenuToken) => {
  setConfirmDialog({
    title: 'Make QR Inactive?',
    message: 'QR ordering will stop working until you generate a new QR code or reactivate this one.',
    confirmLabel: 'Yes, Make Inactive',
    variant: 'warning',
    onConfirm: () => {
      setConfirmDialog(null);
      executeDeactivateToken(token);
    },
  });
};

const executeDeactivateToken = async (token: MenuToken) => {
  setDeactivatingTokenId(token.id);
  try {
    const res = await apiFetch(`/api/v1/menu-tokens/${token.id}/deactivate/`, {
      method: 'POST',
    });
    if (!res.ok) {
      let msg = '';
      try {
        const body = await res.text();
        try {
          const d = JSON.parse(body);
          msg = d?.detail || d?.message || d?.error || '';
        } catch {
          msg = /<[a-z][\s\S]*>/i.test(body) ? '' : body.trim();
        }
      } catch {}
      throw new Error(msg || `Failed to deactivate QR code (HTTP ${res.status}).`);
    }
    await fetchTokens();
  } catch (err) {
    setQrError(err instanceof Error ? err.message : 'Failed to deactivate QR code.');
  } finally {
    setDeactivatingTokenId(null);
  }
};

// Re-render the saved QR image for an existing token (same link) so the printed
// design can be refreshed without invalidating QRs already placed on tables.
const refreshQRImage = async (
  token: MenuToken,
  menuUrl: string | null,
  altText?: string,
  mapKey?: string
) => {
  if (!menuUrl) {
    setQrError('QR URL not available. Please generate a new QR code.');
    return;
  }
  setRefreshingImage(true);
  try {
    await saveQRImageForToken({ ...token, menu_url: menuUrl }, false, altText, true);
    const type = getQrType(altText);
    const rec = await fetchQrPhotoRecord(token.id, type);
    if (rec?.photo_url) {
      setQrPhotoMap((prev) => ({ ...prev, [mapKey ?? type]: rec.photo_url! }));
    }
  } catch (err) {
    setQrError(err instanceof Error ? err.message : 'Failed to refresh QR image.');
  } finally {
    setRefreshingImage(false);
  }
};

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-NP', { year: 'numeric', month: 'short', day: 'numeric' });

  const renderRestaurantTokenCard = (token: MenuToken) => {
    const menuUrl = getMenuUrl(token);
    const savedPhotoUrl = qrPhotoMap[`base-${token.id}`];

    const handleDownload = async () => {
      if (savedPhotoUrl) {
        // The saved image lives on the API host; if the browser blocks the
        // cross-origin fetch, re-render the same poster locally instead.
        const ok = await downloadImage(savedPhotoUrl, `QR-Token-${token.id}.png`);
        if (!ok) downloadQR(`qr-svg-${token.id}`, `QR-Token-${token.id}.png`);
      } else {
        downloadQR(`qr-svg-${token.id}`, `QR-Token-${token.id}.png`);
      }
    };

    return (
      <SubscriptionGuard key={token.id}>
        <div className="rounded-2xl overflow-hidden border flex flex-col" style={{ borderColor: 'rgba(184,147,106,0.3)', background: '#fffdf8' }}>
          <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#513012' }}>
            <span className="text-white font-semibold text-sm" style={{ fontFamily: 'Georgia, serif' }}>
              Token #{token.id}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${token.is_active ? 'bg-green-400 text-green-900' : 'bg-red-300 text-red-900'}`}>
              {token.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <div className="flex justify-center items-center p-6 bg-white">
            <div className="p-3 rounded-xl" style={{ border: '2px solid rgba(184,147,106,0.25)', background: 'white' }}>
              {savedPhotoUrl ? (
                <>
                  <img src={savedPhotoUrl} alt={`QR Token #${token.id}`} width={180} height={180} style={{ display: 'block' }} />
                  {/* Hidden QR keeps a local SVG available so "Download for Printing"
                      can fall back to rendering the poster locally if the saved
                      image can't be fetched (cross-origin). */}
                  {menuUrl && (
                    <QRCode id={`qr-svg-${token.id}`} value={menuUrl} size={180} bgColor="#ffffff" fgColor="secondary" style={{ display: 'none' }} />
                  )}
                </>
              ) : menuUrl ? (
                <QRCode id={`qr-svg-${token.id}`} value={menuUrl} size={180} bgColor="#ffffff" fgColor="secondary" />
              ) : (
                <div className="flex items-center justify-center" style={{ width: 180, height: 180 }}>
                  <p className="text-xs text-center italic" style={{ color: '#9a7458' }}>
                    QR unavailable — click &quot;Generate QR Code&quot; above to create one.
                  </p>
                </div>
              )}
            </div>
          </div>
          <div className="px-4 pb-2">
            <p className="text-xs text-center text-secondary italic">Secure QR — scan to open menu</p>
            <p className="text-xs text-center mt-1" style={{ color: '#c0a080' }}>Created {formatDate(token.created_on)}</p>
          </div>
          <div className="px-4 pb-4 pt-2 space-y-2">
            <Button
              onClick={handleDownload}
              className="w-full"
              variant="outline"
              style={{ borderColor: '#513012', color: '#513012' }}
            >
              <Download className="mr-2 h-4 w-4" />
              Download for Printing
            </Button>
            <Button
              onClick={() => refreshQRImage(token, menuUrl, undefined, `base-${token.id}`)}
              disabled={refreshingImage}
              className="w-full text-xs"
              variant="ghost"
              style={{ color: '#9a7458' }}
            >
              <RefreshCw className={`mr-2 h-3.5 w-3.5 ${refreshingImage ? 'animate-spin' : ''}`} />
              {savedPhotoUrl ? 'Refresh QR Image (same link)' : 'Regenerate Poster (same link)'}
            </Button>
            {token.is_active && (
              <Button
                onClick={() => handleDeactivateToken(token)}
                disabled={deactivatingTokenId === token.id}
                className="w-full text-xs"
                variant="outline"
                style={{ borderColor: '#b45309', color: '#b45309' }}
              >
                <Power className={`mr-2 h-3.5 w-3.5 ${deactivatingTokenId === token.id ? 'animate-spin' : ''}`} />
                {deactivatingTokenId === token.id ? 'Deactivating...' : 'Make Inactive'}
              </Button>
            )}
            {!token.is_active && (
              <>
                <Button
                  onClick={() => handleActivateToken(token)}
                  disabled={activatingTokenId === token.id}
                  className="w-full text-xs"
                  variant="outline"
                  style={{ borderColor: '#15803d', color: '#15803d' }}
                >
                  <RotateCcw className={`mr-2 h-3.5 w-3.5 ${activatingTokenId === token.id ? 'animate-spin' : ''}`} />
                  {activatingTokenId === token.id ? 'Activating...' : 'Make Active'}
                </Button>
                <Button
                  onClick={() => handleDeleteToken(token)}
                  disabled={deletingTokenId === token.id}
                  className="w-full text-xs"
                  variant="outline"
                  style={{ borderColor: '#dc2626', color: '#dc2626' }}
                >
                  <Trash2 className={`mr-2 h-3.5 w-3.5 ${deletingTokenId === token.id ? 'animate-pulse' : ''}`} />
                  {deletingTokenId === token.id ? 'Deleting...' : 'Delete QR'}
                </Button>
              </>
            )}
          </div>
        </div>
      </SubscriptionGuard>
    );
  };


//             onClick={() => handleDeleteLocation(location.id)}
//             className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-400/80 text-white hover:bg-red-500 transition-colors"
//           >
//             Remove
//           </button>
//         </div>
//         <div className="flex justify-center items-center p-6 bg-white">
//           <div className="p-3 rounded-xl" style={{ border: '2px solid rgba(184,147,106,0.25)', background: 'white' }}>
//             <QRCode id={svgId} value={menuUrl} size={180} bgColor="#ffffff" fgColor="secondary" />
//           </div>
//         </div>
//         <div className="px-4 pb-2">
//           <p className="text-xs text-center text-secondary italic">Secure QR — {locationLabelCap} {label} orders</p>
//         </div>
//         <div className="px-4 pb-4 pt-2">
//           <Button
//             onClick={() => downloadQR(svgId, `QR-${locationLabelCap}-${label}.png`, label)}
//             className="w-full"
//             variant="outline"
//             style={{ borderColor: '#513012', color: '#513012' }}
//           >
//             <Download className="mr-2 h-4 w-4" />
//             Download for Printing
//           </Button>
//         </div>
//       </div>
//     </SubscriptionGuard>
//   );
// };
const renderTableQRCard = (location: DineLocation) => {
  if (!baseToken) return null;
  const label = location.label;
  const svgId = `qr-svg-table-${location.id}`;
  const urlParam = isHotel ? 'room_number' : 'table_number';
  const baseMenuUrl = getMenuUrl(baseToken);
  const menuUrl = baseMenuUrl ? `${baseMenuUrl}&${urlParam}=${encodeURIComponent(label)}` : '';
  const altText = `${locationLabelCap} ${label}`;
  const type = getQrType(altText);
  const savedPhotoUrl = qrPhotoMap[type];   // ✅ exact match, deterministic

  const handleDownload = async () => {
    if (savedPhotoUrl) {
      const ok = await downloadImage(savedPhotoUrl, `QR-${locationLabelCap}-${label}.png`);
      if (!ok) downloadQR(svgId, `QR-${locationLabelCap}-${label}.png`, label);
    } else {
      downloadQR(svgId, `QR-${locationLabelCap}-${label}.png`, label);
    }
  };

  return (
    <SubscriptionGuard key={location.id}>
      <div className="rounded-2xl overflow-hidden border flex flex-col" style={{ borderColor: 'rgba(184,147,106,0.3)', background: '#fffdf8' }}>
        <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#513012' }}>
          <span className="text-white font-semibold text-sm" style={{ fontFamily: 'Georgia, serif' }}>
            {locationLabelCap} {label}
          </span>
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${location.is_active ? 'bg-green-400 text-green-900' : 'bg-red-300 text-red-900'}`}>
              {location.is_active ? 'Active' : 'Inactive'}
            </span>
            <button
              onClick={() => refreshQRImage(baseToken, baseMenuUrl ? `${baseMenuUrl}&${urlParam}=${encodeURIComponent(label)}` : null, altText, type)}
              disabled={refreshingImage}
              title="Refresh QR image (same link)"
              className="w-7 h-7 rounded-full flex items-center justify-center text-white bg-white/15 hover:bg-white/25 transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshingImage ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        <div className="flex justify-center items-center p-6 bg-white">
          <div className="p-3 rounded-xl" style={{ border: '2px solid rgba(184,147,106,0.25)', background: 'white' }}>
            {savedPhotoUrl ? (
              <>
                <img
                  src={savedPhotoUrl}
                  alt={altText}
                  width={180}
                  height={180}
                  style={{ display: 'block', ...(location.is_active ? {} : { opacity: 0.35, filter: 'grayscale(1)' }) }}
                />
                {menuUrl && (
                  <QRCode id={svgId} value={menuUrl} size={180} bgColor="#ffffff" fgColor="secondary" style={{ display: 'none' }} />
                )}
              </>
            ) : menuUrl ? (
              <QRCode id={svgId} value={menuUrl} size={180} bgColor="#ffffff" fgColor="secondary" style={location.is_active ? {} : { opacity: 0.35, filter: 'grayscale(1)' }} />
            ) : (
              <div className="flex items-center justify-center" style={{ width: 180, height: 180 }}>
                <p className="text-xs text-center italic" style={{ color: '#9a7458' }}>
                  QR unavailable — regenerate the restaurant QR code.
                </p>
              </div>
            )}
          </div>
        </div>
        <div className="px-4 pb-2">
          <p className="text-xs text-center text-secondary italic">
            {location.is_active
              ? `Secure QR — ${locationLabelCap} ${label} orders`
              : `Deactivated — customers can't place orders from ${locationLabelCap} ${label}`}
          </p>
        </div>
        <div className="px-4 pb-4 pt-2 space-y-2">
          <Button onClick={handleDownload} className="w-full" variant="outline" style={{ borderColor: '#513012', color: '#513012' }}>
            <Download className="mr-2 h-4 w-4" />
            Download for Printing
          </Button>
          <Button
            onClick={() => handleToggleLocationActive(location)}
            disabled={togglingLocationId === location.id}
            className="w-full text-xs"
            variant="outline"
            style={{ borderColor: location.is_active ? '#b45309' : '#15803d', color: location.is_active ? '#b45309' : '#15803d' }}
          >
            {location.is_active ? (
              <><Power className={`mr-2 h-3.5 w-3.5 ${togglingLocationId === location.id ? 'animate-pulse' : ''}`} /> Deactivate</>
            ) : (
              <><RotateCcw className={`mr-2 h-3.5 w-3.5 ${togglingLocationId === location.id ? 'animate-spin' : ''}`} /> Activate</>
            )}
          </Button>
          <Button
            onClick={() => handleDeleteLocation(location.id)}
            className="w-full text-xs"
            variant="outline"
            style={{ borderColor: '#dc2626', color: '#dc2626' }}
          >
            <Trash2 className="mr-2 h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </div>
    </SubscriptionGuard>
  );
};
  return (
    <>
      {showConfirm && (
        <GenerateConfirmDialog tokenCount={restaurantTokens.length} onConfirm={handleConfirmedGenerate} onCancel={() => setShowConfirm(false)} />
      )}
   {showTableConfirm && (
   <GenerateConfirmDialog
    tokenCount={dineLocations.length}
    tableLabel={`${locationLabelCap}s: ${bulkInput.split(/[\n,]/).map(s => s.trim()).filter(Boolean).join(', ')}`}
    onConfirm={() => { setShowTableConfirm(false); if (bulkAddForRestaurant) { handleBulkAddLocationsOnly(); } else { handleBulkAddLocations(); } }}
    onCancel={() => { setShowTableConfirm(false); setBulkAddForRestaurant(false); }}
  />
      )}
      {confirmDialog && (
        <ConfirmDialog
          title={confirmDialog.title}
          message={confirmDialog.message}
          confirmLabel={confirmDialog.confirmLabel}
          variant={confirmDialog.variant}
          onConfirm={confirmDialog.onConfirm}
          onCancel={() => setConfirmDialog(null)}
        />
      )}

      <div className="px-4 sm:px-6 py-8 space-y-8 max-w-3xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold" style={{ color: '#513012', fontFamily: 'Georgia, serif' }}>QR Menu Codes</h1>
          <p className="text-sm text-secondary mt-1">
            Generate QR codes for your restaurant or per table. Customers scan to view your menu instantly.
          </p>
        </div>

        {qrError && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertTriangle size={16} className="shrink-0" />
            {qrError}
          </div>
        )}

        {/* NEW: ask the admin which mode they want before showing any generation UI */}
        {/* {qrMode === null && <ModeSelectionScreen onSelect={handleSelectMode} />} */}
{qrMode === null && <ModeSelectionScreen onSelect={handleSelectMode} isHotel={isHotel} />}
        {qrMode !== null && (
          <>
            <div className="flex items-center justify-between">
              <div
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold w-fit"
                style={{ background: '#513012', color: '#fdf6ec' }}
              >
                {qrMode === 'restaurant' ? (
                  <><QrCode className="h-4 w-4" /> Restaurant QR</>
                ) : (
                  <><Table2 className="h-4 w-4" /> {isHotel ? 'Room-wise QR' : 'Table-wise QR'}</>
                )}
              </div>
              <button
                onClick={handleChangeMode}
                className="text-xs font-medium"
                style={{ color: '#9a7458', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}
              >
                ⚙️ Change QR type
              </button>
            </div>

            {qrMode === 'restaurant' && (
              <>
                <Card className="border-accent">
                  <CardHeader>
                    <CardTitle className="text-lg" style={{ color: '#513012' }}>Generate New QR Code</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <p className="text-sm text-gray-600 flex-1">
                      Each QR code links directly to your restaurant menu via a secure token. Print and place on tables.
                    </p>
                    <Button
                      onClick={handleGenerateClick}
                      disabled={generating || !restaurantId}
                      size="lg"
                      className="whitespace-nowrap"
                      style={{ background: '#513012', color: 'white' }}
                    >
                      {generating ? (<><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Generating…</>) : (<><QrCode className="mr-2 h-5 w-5" /> Generate QR Code</>)}
                    </Button>
                  </CardContent>
                </Card>

                {/* ── Table/Room management for restaurant-wide QR mode ── */}
                {!isHotel && (
                  <>
                    {dineLocations.length === 0 ? (
                      <Card style={{ border: '1.5px solid #f59e0b', background: '#fffbeb' }}>
                        <CardContent className="flex flex-col sm:flex-row items-start gap-4 py-4">
                          <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: '#fef3c7' }}>
                            <span className="text-xl">⚠️</span>
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-sm" style={{ color: '#92400e' }}>
                              No {locationLabelPlural} configured yet
                            </p>
                            <p className="text-xs mt-1" style={{ color: '#a16207' }}>
                              Customers scanning this QR will need to select their {locationLabel} before ordering.
                              Add your {locationLabelPlural} below so the selection grid works correctly.
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    ) : (
                      <Card style={{ border: '1px solid rgba(184,147,106,0.3)', background: '#f0faf4' }}>
                        <CardContent className="py-3">
                          <p className="text-xs font-medium" style={{ color: '#166534' }}>
                            ✅ {dineLocations.length} {locationLabelPlural} configured — customers will see these when ordering
                          </p>
                        </CardContent>
                      </Card>
                    )}

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base" style={{ color: '#513012' }}>Manage {locationLabelCap}s</CardTitle>
                        {usage && (
                          <p className="text-xs text-gray-500 mt-1">
                            {usage.used}{usage.limit != null ? `/${usage.limit}` : ''} {locationLabelPlural} used
                            {usage.remaining != null && ` · ${usage.remaining} remaining`}
                          </p>
                        )}
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {/* Single add */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                          <div className="flex-1 w-full">
                            <label className="text-sm text-gray-600 mb-1 block">
                              Add one {locationLabel} at a time
                            </label>
                            <input
                              type="text"
                              maxLength={30}
                              value={tableNumberInput}
                              onChange={(e) => setTableNumberInput(e.target.value)}
                              placeholder="e.g. 1, 5, VIP, T99"
                              className="mt-1 w-full sm:w-48 rounded-lg px-3 py-2 text-sm"
                              style={{ border: '1px solid rgba(184,147,106,0.4)', color: '#513012' }}
                            />
                          </div>
                          <Button
                            onClick={() => {
                              if (!tableNumberInput.trim()) { setQrError(`Please enter a ${locationLabel} label.`); return; }
                              handleAddSingleLocationOnly();
                            }}
                            disabled={addingLocation || !restaurantId}
                            size="lg"
                            className="whitespace-nowrap"
                            style={{ background: '#513012', color: 'white' }}
                          >
                            {addingLocation ? (<><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Adding…</>) : (<><Table2 className="mr-2 h-5 w-5" /> Add {locationLabelCap}</>)}
                          </Button>
                        </div>

                        {/* Bulk add */}
                        <div className="pt-3 border-t border-gray-100">
                          <label className="text-sm text-gray-600 mb-1 block">
                            Or add multiple at once (comma or newline separated)
                          </label>
                          <textarea
                            value={bulkInput}
                            onChange={(e) => setBulkInput(e.target.value)}
                            placeholder="1, 2, 3, 5, VIP, T99"
                            rows={2}
                            className="mt-1 w-full rounded-lg px-3 py-2 text-sm"
                            style={{ border: '1px solid rgba(184,147,106,0.4)', color: '#513012' }}
                          />
                          <Button
                            onClick={() => { setBulkAddForRestaurant(true); setShowTableConfirm(true); }}
                            disabled={generatingTable || !restaurantId || !bulkInput.trim()}
                            size="sm"
                            variant="outline"
                            className="mt-2"
                            style={{ borderColor: '#513012', color: '#513012' }}
                          >
                            {generatingTable ? (<><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Adding…</>) : `Bulk Add ${locationLabelCap}s`}
                          </Button>
                        </div>

                        {locationError && (
                          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{locationError}</p>
                        )}
                      </CardContent>
                    </Card>
                  </>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle style={{ color: '#513012' }}>Your QR Codes {!loading && `(${restaurantTokens.length})`}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {loading && <TokenGridSkeleton />}
                    {!loading && restaurantTokens.length === 0 && (
                      <div className="text-center py-12 text-secondary">
                        <QrCode className="mx-auto mb-3 h-12 w-12 opacity-30" />
                        <p>No QR codes yet. Generate your first one above.</p>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">{restaurantTokens.map(renderRestaurantTokenCard)}</div>
                  </CardContent>
                </Card>
              </>
            )}

            {qrMode === 'table' && (
              <>
               <Card className="border-accent">
                  <CardHeader>
                    <CardTitle className="text-lg" style={{ color: '#513012' }}>Add {locationLabelCap}s</CardTitle>
                    {usage && (
                      <p className="text-xs text-gray-500 mt-1">
                        {usage.used}{usage.limit != null ? `/${usage.limit}` : ''} {locationLabelPlural} used
                        {usage.remaining != null && ` · ${usage.remaining} remaining`}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Single add */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                      <div className="flex-1 w-full">
                        <label className="text-sm text-gray-600 mb-1 block">
                          Add one {locationLabel} at a time
                        </label>
                        <input
                          type="text"
                          maxLength={30}
                          value={tableNumberInput}
                          onChange={(e) => setTableNumberInput(e.target.value)}
                          placeholder={isHotel ? 'e.g. 100A, 1001' : 'e.g. 1, 5, VIP, T99'}
                          className="mt-1 w-full sm:w-48 rounded-lg px-3 py-2 text-sm"
                          style={{ border: '1px solid rgba(184,147,106,0.4)', color: '#513012' }}
                        />
                      </div>
                      <Button
                        onClick={handleTableGenerateClick}
                        disabled={addingLocation || !restaurantId}
                        size="lg"
                        className="whitespace-nowrap"
                        style={{ background: '#513012', color: 'white' }}
                      >
                        {addingLocation ? (<><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Adding…</>) : (<><Table2 className="mr-2 h-5 w-5" /> Add {locationLabelCap}</>)}
                      </Button>
                    </div>

                    {/* Bulk add */}
                    <div className="pt-3 border-t border-gray-100">
                      <label className="text-sm text-gray-600 mb-1 block">
                        Or add multiple at once (comma or newline separated)
                      </label>
                      <textarea
                        value={bulkInput}
                        onChange={(e) => setBulkInput(e.target.value)}
                        placeholder={isHotel ? '100A, 100B, 200A, VIP-1' : '1, 2, 5, VIP, T99'}
                        rows={2}
                        className="mt-1 w-full rounded-lg px-3 py-2 text-sm"
                        style={{ border: '1px solid rgba(184,147,106,0.4)', color: '#513012' }}
                      />
                      <Button
                        onClick={() => setShowTableConfirm(true)}
                        disabled={generatingTable || !restaurantId || !bulkInput.trim()}
                        size="sm"
                        variant="outline"
                        className="mt-2"
                        style={{ borderColor: '#513012', color: '#513012' }}
                      >
                        {generatingTable ? (<><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Adding…</>) : `Bulk Add ${locationLabelCap}s`}
                      </Button>
                    </div>

                    {locationError && (
                      <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{locationError}</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle style={{ color: '#513012' }}>{locationLabelCap} QR Codes {!locationsLoading && `(${dineLocations.length})`}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {locationsLoading && <TokenGridSkeleton />}
                    {!locationsLoading && dineLocations.length === 0 && (
                      <div className="text-center py-12 text-secondary">
                        <Table2 className="mx-auto mb-3 h-12 w-12 opacity-30" />
                        <p>No {locationLabel} QR codes yet. Add a {locationLabel} above to generate one.</p>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">{dineLocations.map(renderTableQRCard)}</div>
                  </CardContent>
                </Card>
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}

function TokenGridSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      {[...Array(2)].map((_, i) => (
        <div key={i} className="rounded-2xl overflow-hidden border flex flex-col" style={{ borderColor: 'rgba(184,147,106,0.3)', background: '#fffdf8' }}>
          <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#513012' }}>
            <Skeleton className="h-5 w-24 bg-gray-300" />
            <Skeleton className="h-5 w-16 bg-gray-300 rounded-full" />
          </div>
          <div className="flex justify-center items-center p-6 bg-white">
            <div className="p-3 rounded-xl" style={{ border: '2px solid rgba(184,147,106,0.25)', background: 'white' }}>
              <Skeleton className="w-45 h-[180px] bg-gray-200" />
            </div>
          </div>
          <div className="px-4 pb-2 space-y-2">
            <Skeleton className="h-3 w-32 mx-auto bg-gray-200" />
            <Skeleton className="h-3 w-24 mx-auto bg-gray-200" />
          </div>
          <div className="px-4 pb-4 pt-2">
            <Skeleton className="h-10 w-full bg-gray-200" />
          </div>
        </div>
      ))}
    </div>
  );
}
