'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch } from '@/lib/api';
import { useRequirePermission } from '@/hooks/usePermission';
import { Download, QrCode, RefreshCw, RotateCcw, AlertTriangle, X, Table2, Trash2, Power, Pencil, Check, Search } from 'lucide-react';
import QRCode from 'react-qr-code';
import SubscriptionGuard from '@/components/restaurant-admin/SubscriptionGuard';
import { useAuth } from '@/context/AuthContext';
import { buildMenuUrl, menuUrlForToken, menuUrlWithLocation } from '@/lib/menuUrl';
// Print-poster canvas size for generated QR images (px).
import Swal from 'sweetalert2';

const QR_POSTER_W = 600;
const QR_POSTER_H = 840;
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { TablePagination } from '@/components/ui/pagination';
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
        <h2 className="text-center font-bold text-xl mb-2 text-[#513012] dark:text-white" >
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

export default function QRMenuPage() {
  const [restaurantId, setRestaurantId] = useState<number | null>(null);
  const [restaurantName, setRestaurantName] = useState<string>('');
  const [tokens, setTokens] = useState<MenuToken[]>([]);
  const [generating, setGenerating] = useState(false);
  // QR type tabs: tables come first (they are the prerequisite), then the
  // single whole-restaurant code.
  const [qrTab, setQrTab] = useState<'restaurant' | 'tables'>('tables');
  const [qrGridPage, setQrGridPage] = useState(1);
  // Your-QR-Codes (step 2) tab + table-QR generation controls.
  const [selectedTableIds, setSelectedTableIds] = useState<number[]>([]);
  const [generatingTableQrs, setGeneratingTableQrs] = useState(false);
  const [tableSearch, setTableSearch] = useState('');
  const [genProgress, setGenProgress] = useState<{ done: number; total: number } | null>(null);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deletingQrType, setDeletingQrType] = useState<string | null>(null);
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

  const [tableNumberInput, setTableNumberInput] = useState(''); // single add input (label text)
  const [bulkInput, setBulkInput] = useState(''); // comma/newline separated bulk labels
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

  const [qrPhotoMap, setQrPhotoMap] = useState<Record<string, string>>({});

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
      if (t.table_number != null || t.room_number != null) return t;
      if (!t.menu_url) return t;
      try {
        const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
        const url = new URL(t.menu_url, base);
        const tn = url.searchParams.get('table_number');
        const rn = url.searchParams.get('room_number');
        if (tn) return { ...t, table_number: tn };
        if (rn) return { ...t, room_number: rn };
      } catch {
        // fallback: parse query string manually for relative URLs
        const qIdx = t.menu_url.indexOf('?');
        if (qIdx !== -1) {
          const params = new URLSearchParams(t.menu_url.slice(qIdx));
          const tn = params.get('table_number');
          const rn = params.get('room_number');
          if (tn) return { ...t, table_number: tn };
          if (rn) return { ...t, room_number: rn };
        }
      }
      return t;
    });

    setTokens(parsedList);
    return parsedList;
  } catch (err) {
    setTokens([]);
    return [];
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
  } else {
    setLoading(false);
  }
}, [restaurantId]);

const restaurantTokens = tokens;
const baseToken = tokens[0];

const getMenuUrl = (tokenItem: MenuToken): string | null => {
  // localStorage holds URLs we generated earlier; validate it too so a stale
  // backend/API URL can never end up inside a QR code.
  const saved =
    typeof window !== 'undefined' ? localStorage.getItem(`qr_token_url_${tokenItem.id}`) : null;
  return menuUrlForToken(tokenItem, restaurantId, saved);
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

  const baseTokenPromiseRef = useRef<Promise<MenuToken | null> | null>(null);
  // `tokens` is captured per render. Right after we create a token the state
  // update has not been applied to an in-flight handler's closure yet, so that
  // closure would still see an empty list and generate a SECOND token —
  // uploading posters against one token while the UI looks them up on the
  // other. This ref bridges that gap.
  const baseTokenRef = useRef<MenuToken | null>(null);
  // Once the token list is authoritative again, drop the cached token —
  // otherwise a base token the user deleted could linger here and later
  // upload posters against a token that no longer exists.
  useEffect(() => {
    if (tokens.length === 0) baseTokenRef.current = null;
  }, [tokens]);
  const getOrCreateBaseToken = async (): Promise<MenuToken | null> => {
    // Live state wins; the ref only covers the window right after creation.
    const known = tokens.length > 0 ? tokens[0] : baseTokenRef.current;
    if (known) return known;
    if (!baseTokenPromiseRef.current) {
      baseTokenPromiseRef.current = generateBaseToken()
        .then((token) => {
          if (token) baseTokenRef.current = token;
          return token;
        })
        .finally(() => {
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
    const frontendMenuUrl = buildMenuUrl(restaurantId, newToken.raw_token);
    if (frontendMenuUrl) {
      localStorage.setItem(`qr_token_url_${newToken.id}`, frontendMenuUrl);
    }

    setTokens((prev) => [...prev, newToken]);

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await saveQRImageForToken({ ...newToken, menu_url: frontendMenuUrl ?? undefined }, false);
        break;
      } catch (err) {
        console.warn(`QR poster upload attempt ${attempt + 1} failed:`, err);
        if (attempt === 0) {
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
    // Creating a table must NOT create a QR code — QR generation is a
    // separate, explicit step (Step 2).
    handleAddSingleLocationOnly();
  };

 const generateQRForLabel = async (label: string, existingBase?: MenuToken) => {
  // Prefer the token the caller already resolved. Re-resolving it here goes
  // through getOrCreateBaseToken() and, on a stale closure, would mint a new
  // token whose poster the caller then fails to find.
  const base = existingBase ?? (await getOrCreateBaseToken());
  // Throw instead of returning quietly: callers batch these and rely on the
  // rejection to report which tables failed.
  if (!base) { throw new Error('Could not create QR code. Please try again.'); }
  const baseMenuUrl = getMenuUrl(base);
  const menuUrl = menuUrlWithLocation(baseMenuUrl, isHotel, label);
  if (!menuUrl) {
    throw new Error('QR menu URL not available. Please regenerate the restaurant QR code first.');
  }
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
  for (const v of Object.values(obj)) {
    if (typeof v === 'string' && v.trim()) return v;
    if (Array.isArray(v) && typeof v[0] === 'string' && v[0].trim()) return v[0];
  }
  return '';
};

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

const handleBulkAddLocations = async () => {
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

    // Creating tables must NOT create QR codes — QR generation is a separate,
    // explicit step (Step 3).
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
  if (!altText) return 'qr';
  return `qr-${altText.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;
};

// A table/room has a usable QR only after its poster has been generated.
const tableQrAltText = (location: DineLocation) => `${locationLabelCap} ${location.label}`;
const hasGeneratedTableQr = (location: DineLocation) =>
  Boolean(qrPhotoMap[getQrType(tableQrAltText(location))]);

// Deleting a table also throws away its printed QR: the label is part of the
// QR link, so re-adding the same label later still needs a fresh QR + print.
const handleDeleteLocation = (location: DineLocation) => {
  const hasQr = hasGeneratedTableQr(location);
  setConfirmDialog({
    title: `Remove ${locationLabelCap} ${location.label}?`,
    message: hasQr
      ? `This removes ${locationLabelCap} ${location.label} and deletes its saved QR poster. The QR already printed for this ${locationLabel} will stop working — customers scanning it can no longer order. If you want that ${locationLabel} back, you must add it again and print a new QR.`
      : `This will permanently remove ${locationLabelCap} ${location.label} from your list.`,
    confirmLabel: 'Yes, Remove',
    variant: 'danger',
    onConfirm: () => {
      setConfirmDialog(null);
      executeDeleteLocation(location);
    },
  });
};

// Remove a table's saved QR poster (keyed by its label) so the backend does not
// keep an orphaned poster that no table points at any more.
const deleteTableQrPoster = async (location: DineLocation): Promise<boolean> => {
  if (!baseToken) return true;
  const type = getQrType(`${locationLabelCap} ${location.label}`);
  try {
    const rec = await fetchQrPhotoRecord(baseToken.id, type);
    if (rec?.id != null) {
      await apiFetch(`/api/v1/photo/${rec.id}/`, { method: 'DELETE' });
    }
    setQrPhotoMap((prev) => {
      const next = { ...prev };
      delete next[type];
      return next;
    });
    return true;
  } catch {
    // Best-effort — the table/rename still succeeds even if cleanup fails.
    return false;
  }
};

const executeDeleteLocation = async (location: DineLocation) => {
  try {
    await deleteTableQrPoster(location);
    await apiFetch(`/api/v1/dine-locations/${location.id}/`, { method: 'DELETE' });
    await fetchDineLocations();
    await fetchUsage();
  } catch {
    setQrError(`Failed to remove ${locationLabel}.`);
  }
};

// ── Step 2: table QR generation (explicit, multi-select) ─────────────────
const toggleTableSelected = (id: number) =>
  setSelectedTableIds((prev) =>
    prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
  );

// Search keeps the picker usable for restaurants with many tables/rooms.
const visibleTables = dineLocations.filter((l) =>
  l.label.toLowerCase().includes(tableSearch.trim().toLowerCase()),
);

// The generated-QR grid below mounts only a window of cards: each card renders
// a QR SVG (plus a hidden 400px one), and remounting every table's poster on a
// tab switch was the click cost.
/** Generated-table QR cards are heavy (a QR SVG each); mount only a window. */
const QR_GRID_PAGE_SIZE = 8;
const generatedTables = visibleTables.filter(hasGeneratedTableQr);
const generatedTableCount = dineLocations.filter(hasGeneratedTableQr).length;
const qrGridTotalPages = Math.max(1, Math.ceil(generatedTables.length / QR_GRID_PAGE_SIZE));
const qrGridViewPage = Math.min(qrGridPage, qrGridTotalPages);
const qrGridRangeStart = generatedTables.length === 0 ? 0 : (qrGridViewPage - 1) * QR_GRID_PAGE_SIZE + 1;
const qrGridRangeEnd = Math.min(qrGridViewPage * QR_GRID_PAGE_SIZE, generatedTables.length);
const pagedGeneratedTables = generatedTables.slice(
  (qrGridViewPage - 1) * QR_GRID_PAGE_SIZE,
  qrGridViewPage * QR_GRID_PAGE_SIZE,
);

const toggleSelectAllTables = () =>
  setSelectedTableIds((prev) => {
    const ids = visibleTables.map((l) => l.id);
    const allSelected = ids.length > 0 && ids.every((id) => prev.includes(id));
    return allSelected
      ? prev.filter((id) => !ids.includes(id))
      : Array.from(new Set([...prev, ...ids]));
  });

const selectTablesMissingQr = () =>
  setSelectedTableIds(dineLocations.filter((l) => !hasGeneratedTableQr(l)).map((l) => l.id));

// Generate a few posters at a time so 50 tables don't fire 50 canvas renders
// and uploads simultaneously.
const TABLE_QR_BATCH = 4;

const generateSelectedTableQrs = async () => {
  const selected = dineLocations.filter((l) => selectedTableIds.includes(l.id));
  if (selected.length === 0) {
    setQrError(`Select at least one ${locationLabel} to generate its QR code.`);
    return;
  }
  setGeneratingTableQrs(true);
  setQrError('');
  setGenProgress({ done: 0, total: selected.length });
  try {
    const base = await getOrCreateBaseToken();
    if (!base) {
      setQrError('Could not create the QR code. Please try again.');
      return;
    }
    const entries: Record<string, string> = {};
    const failedIds: number[] = [];
    for (let i = 0; i < selected.length; i += TABLE_QR_BATCH) {
      const batch = selected.slice(i, i + TABLE_QR_BATCH);
      await Promise.all(
        batch.map(async (l) => {
          const type = getQrType(`${locationLabelCap} ${l.label}`);
          try {
            await generateQRForLabel(l.label, base);
            // Read the poster back so the card can render it. Retry briefly —
            // a null here used to be swallowed and looked like nothing
            // happened, so a persistent miss is now reported as a failure.
            let url: string | null = null;
            for (let attempt = 0; attempt < 3 && !url; attempt += 1) {
              if (attempt > 0) await new Promise((r) => setTimeout(r, 400));
              url = await fetchQrPhoto(base.id, type);
            }
            if (url) {
              entries[type] = url;
            } else {
              failedIds.push(l.id);
            }
          } catch {
            // One bad table must not abort the whole batch.
            failedIds.push(l.id);
          }
        }),
      );
      setGenProgress({ done: Math.min(i + TABLE_QR_BATCH, selected.length), total: selected.length });
    }
    setQrPhotoMap((prev) => ({ ...prev, ...entries }));
    await fetchTokens();
    // Keep failed tables selected so the user can retry them quickly.
    setSelectedTableIds(failedIds);
    if (failedIds.length > 0) {
      setQrError(
        `${failedIds.length} of ${selected.length} QR code${selected.length > 1 ? 's' : ''} could not be generated. They are still selected — try again.`,
      );
    }
  } catch (err) {
    setQrError(err instanceof Error ? err.message : `Failed to generate ${locationLabel} QR codes.`);
  } finally {
    setGeneratingTableQrs(false);
    setGenProgress(null);
  }
};

// ── Step 1: rename a table/room (renaming changes its QR link) ─────────────
const startRename = (location: DineLocation) => {
  setRenamingId(location.id);
  setRenameValue(location.label);
};

const cancelRename = () => {
  setRenamingId(null);
  setRenameValue('');
};

// Renaming changes the label inside the QR link, so an already-generated QR
// becomes unusable. Warn before doing it (only when a QR actually exists).
const handleRenameLocation = (location: DineLocation) => {
  const next = renameValue.trim();
  if (!next || next === location.label) {
    cancelRename();
    return;
  }
  if (!hasGeneratedTableQr(location)) {
    executeRenameLocation(location);
    return;
  }
  setConfirmDialog({
    title: `Rename ${locationLabelCap} ${location.label}?`,
    message: `The QR code generated for ${locationLabelCap} ${location.label} points at "${location.label}". After renaming it to "${next}" that QR will stop working and its saved poster will be deleted — you must generate and print a new QR for ${locationLabelCap} ${next}.`,
    confirmLabel: 'Yes, Rename',
    variant: 'warning',
    onConfirm: () => {
      setConfirmDialog(null);
      executeRenameLocation(location);
    },
  });
};

const executeRenameLocation = async (location: DineLocation) => {
  const next = renameValue.trim();
  if (!next || next === location.label) {
    cancelRename();
    return;
  }
  try {
    const res = await apiFetch(`/api/v1/dine-locations/${location.id}/`, {
      method: 'PATCH',
      body: JSON.stringify({ label: next }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(extractErrorFromBody(body, `Failed to rename ${locationLabel}.`));
    }
    // The stale poster is keyed by the old label and now points at a table that
    // no longer exists — drop it so it cannot be downloaded/printed by mistake.
    await deleteTableQrPoster(location);
    cancelRename();
    await fetchDineLocations();
  } catch (err) {
    setQrError(err instanceof Error ? err.message : `Failed to rename ${locationLabel}.`);
  }
};

// ── Delete a table's QR poster (keeps the table itself) ───────────────────
const handleDeleteTableQrPoster = (location: DineLocation) => {
  const altText = `${locationLabelCap} ${location.label}`;
  setConfirmDialog({
    title: `Delete this ${locationLabelCap} QR?`,
    message: `This removes the saved QR poster for ${locationLabelCap} ${location.label}. The ${locationLabel} stays in your list and you can generate its QR again later.`,
    confirmLabel: 'Yes, Delete QR',
    variant: 'danger',
    onConfirm: () => {
      setConfirmDialog(null);
      executeDeleteTableQrPoster(location, altText);
    },
  });
};

const executeDeleteTableQrPoster = async (location: DineLocation, altText: string) => {
  if (!baseToken) return;
  setDeletingQrType(getQrType(altText));
  try {
    const ok = await deleteTableQrPoster(location);
    if (!ok) setQrError('Failed to delete the QR poster. Please try again.');
  } finally {
    setDeletingQrType(null);
  }
};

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

const logoCacheRef = useRef<Map<string, Promise<HTMLImageElement | null>>>(new Map());
const loadLogoImage = (): Promise<HTMLImageElement | null> => {
  const photo = (restaurant?.photos ?? []).find((p) => p.purpose === 'logo');
  let url = photo?.photo_url || null;
  if (!url) return Promise.resolve(null);
  if (!/^https?:\/\//i.test(url)) {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/+$/, '');
    url = `${apiBase}${url.startsWith('/') ? '' : '/'}${url}`;
  }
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

  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#513012';
  ctx.fillRect(0, 0, W, 12);
  ctx.fillRect(0, H - 12, W, 12);

  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.font = '26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🍴', 42, 48);
  ctx.fillText('🍴', W - 42, 48);
  ctx.fillText('🍴', 42, H - 46);
  ctx.fillText('🍴', W - 42, H - 46);
  ctx.restore();

  let y = 58;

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

useEffect(() => {
  if (tokens.length === 0) return;
  tokens.forEach((t) => {
    fetchQrPhoto(t.id, 'qr').then((url) => {
      if (url) {
        setQrPhotoMap((prev) => ({ ...prev, [`base-${t.id}`]: url }));
      }
    });
  });
}, [tokens]);

useEffect(() => {
  if (!restaurantName || tokens.length === 0) return;
  tokens.forEach((t) => {
    if (qrPhotoMap[`base-${t.id}`]) return;
    // const menuUrl = t.menu_url || getMenuUrl(t);
    const menuUrl = getMenuUrl(t) || t.menu_url;
    if (!menuUrl) return;
    const timer = setTimeout(() => {
      saveQRImageForToken({ ...t, menu_url: menuUrl }, false, undefined, true)
        .then(() => fetchQrPhoto(t.id, 'qr'))
        .then((newUrl) => {
          if (newUrl) setQrPhotoMap((prev) => ({ ...prev, [`base-${t.id}`]: newUrl }));
        })
        .catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  });
}, [tokens, restaurantName]);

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
        if (qrPhotoMapRef.current[type]) return;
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
          msg = /<[a-z][\s\S]*>/i.test(body) ? '' : body.trim();
        }
      } catch {}
      throw new Error(msg || `Failed to delete QR code (HTTP ${res.status}).`);
    }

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
        const ok = await downloadImage(savedPhotoUrl, `QR-Token-${token.id}.png`);
        if (!ok) downloadQR(`qr-svg-${token.id}`, `QR-Token-${token.id}.png`);
      } else {
        downloadQR(`qr-svg-${token.id}`, `QR-Token-${token.id}.png`);
      }
    };

    return (
      <SubscriptionGuard key={token.id}>
        <div className="rounded-xl overflow-hidden border flex flex-col" style={{ borderColor: 'rgba(184,147,106,0.3)', background: '#fffdf8' }}>
          <div className="px-3 py-2 flex items-center justify-between gap-2" style={{ background: '#513012' }}>
            <span className="text-white font-semibold text-xs truncate" style={{ fontFamily: 'Georgia, serif' }}>
              Restaurant QR
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${token.is_active ? 'bg-green-400 text-green-900' : 'bg-red-300 text-red-900'}`}>
                {token.is_active ? 'Active' : 'Inactive'}
              </span>
              <button
                onClick={() => refreshQRImage(token, menuUrl, undefined, `base-${token.id}`)}
                disabled={refreshingImage}
                title="Refresh QR image (same link)"
                className="w-6 h-6 rounded-full flex items-center justify-center text-white bg-white/15 hover:bg-white/25 transition-colors"
              >
                <RefreshCw className={`h-3 w-3 ${refreshingImage ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
          <div className="flex justify-center items-center p-3 bg-white">
            <div className="p-2 rounded-lg" style={{ border: '2px solid rgba(184,147,106,0.25)', background: 'white' }}>
              {savedPhotoUrl ? (
                <img src={savedPhotoUrl} alt={`Restaurant QR #${token.id}`} width={132} height={132} style={{ display: 'block' }} />
              ) : menuUrl ? (
                <QRCode value={menuUrl} size={132} bgColor="#ffffff" fgColor="secondary" />
              ) : (
                <div className="flex items-center justify-center" style={{ width: 132, height: 132 }}>
                  <p className="text-[10px] text-center italic" style={{ color: '#9a7458' }}>
                    QR unavailable
                  </p>
                </div>
              )}
              {/* Hidden high-res copy used for the local download fallback. */}
              {menuUrl && (
                <QRCode id={`qr-svg-${token.id}`} value={menuUrl} size={400} bgColor="#ffffff" fgColor="secondary" style={{ display: 'none' }} />
              )}
            </div>
          </div>
          <div className="px-3 pb-1">
            <p className="text-[10px] text-center text-secondary italic">
              All {locationLabelPlural} · added {formatDate(token.created_on)}
            </p>
          </div>
          <div className="px-3 pb-3 pt-1.5 space-y-1.5">
            <Button onClick={handleDownload} size="sm" className="w-full text-xs" variant="outline" title="Download for printing" style={{ borderColor: '#513012', color: '#513012' }}>
              <Download className="mr-1.5 h-3.5 w-3.5" />
              Download
            </Button>
            {token.is_active ? (
              <Button
                onClick={() => handleDeactivateToken(token)}
                disabled={deactivatingTokenId === token.id}
                size="sm"
                className="w-full text-xs"
                variant="outline"
                style={{ borderColor: '#b45309', color: '#b45309' }}
              >
                <Power className={`mr-1.5 h-3.5 w-3.5 ${deactivatingTokenId === token.id ? 'animate-spin' : ''}`} />
                {deactivatingTokenId === token.id ? 'Deactivating…' : 'Make Inactive'}
              </Button>
            ) : (
              <>
                <Button
                  onClick={() => handleActivateToken(token)}
                  disabled={activatingTokenId === token.id}
                  size="sm"
                  className="w-full text-xs"
                  variant="outline"
                  style={{ borderColor: '#15803d', color: '#15803d' }}
                >
                  <RotateCcw className={`mr-1.5 h-3.5 w-3.5 ${activatingTokenId === token.id ? 'animate-spin' : ''}`} />
                  {activatingTokenId === token.id ? 'Activating…' : 'Make Active'}
                </Button>
                <Button
                  onClick={() => handleDeleteToken(token)}
                  disabled={deletingTokenId === token.id}
                  size="sm"
                  className="w-full text-xs"
                  variant="outline"
                  style={{ borderColor: '#dc2626', color: '#dc2626' }}
                >
                  <Trash2 className={`mr-1.5 h-3.5 w-3.5 ${deletingTokenId === token.id ? 'animate-pulse' : ''}`} />
                  {deletingTokenId === token.id ? 'Deleting…' : 'Delete QR'}
                </Button>
              </>
            )}
          </div>
        </div>
      </SubscriptionGuard>
    );
  };

const renderTableQRCard = (location: DineLocation) => {
  if (!baseToken) return null;
  const label = location.label;
  const svgId = `qr-svg-table-${location.id}`;
  const baseMenuUrl = getMenuUrl(baseToken);
  const menuUrl = menuUrlWithLocation(baseMenuUrl, isHotel, label) ?? '';
  const altText = `${locationLabelCap} ${label}`;
  const type = getQrType(altText);
  const savedPhotoUrl = qrPhotoMap[type];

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
      <div className="rounded-xl overflow-hidden border flex flex-col" style={{ borderColor: 'rgba(184,147,106,0.3)', background: '#fffdf8' }}>
        <div className="px-3 py-2 flex items-center justify-between gap-2" style={{ background: '#513012' }}>
          <span className="text-white font-semibold text-xs truncate" style={{ fontFamily: 'Georgia, serif' }}>
            {locationLabelCap} {label}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${location.is_active ? 'bg-green-400 text-black' : 'bg-red-300 text-red-900'}`}>
              {location.is_active ? 'Active' : 'Inactive'}
            </span>
            <button
              onClick={() => refreshQRImage(baseToken, menuUrl || null, altText, type)}
              disabled={refreshingImage}
              title="Refresh QR image (same link)"
              className="w-6 h-6 rounded-full flex items-center justify-center text-white bg-white/15 hover:bg-white/25 transition-colors"
            >
              <RefreshCw className={`h-3 w-3 ${refreshingImage ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
        <div className="flex justify-center items-center p-3 bg-white">
          <div className="p-2 rounded-lg" style={{ border: '2px solid rgba(184,147,106,0.25)', background: 'white' }}>
            {savedPhotoUrl ? (
              <img
                src={savedPhotoUrl}
                alt={altText}
                width={132}
                height={132}
                style={{ display: 'block', ...(location.is_active ? {} : { opacity: 0.35, filter: 'grayscale(1)' }) }}
              />
            ) : menuUrl ? (
              <QRCode value={menuUrl} size={132} bgColor="#ffffff" fgColor="secondary" style={location.is_active ? {} : { opacity: 0.35, filter: 'grayscale(1)' }} />
            ) : (
              <div className="flex items-center justify-center" style={{ width: 132, height: 132 }}>
                <p className="text-[10px] text-center italic" style={{ color: '#9a7458' }}>
                  QR unavailable
                </p>
              </div>
            )}
            {menuUrl && (
              <QRCode id={svgId} value={menuUrl} size={400} bgColor="#ffffff" fgColor="secondary" style={{ display: 'none' }} />
            )}
          </div>
        </div>
        <div className="px-3 pb-1">
          <p className="text-[10px] text-center text-black dark:text-white italic">
            {location.is_active
              ? `Scan for ${locationLabelCap} ${label}`
              : `Deactivated — orders blocked`}
          </p>
        </div>
        <div className="px-3 pb-3 pt-1.5 space-y-1.5">
          <Button onClick={handleDownload} size="sm" className="w-full text-xs" variant="outline" title="Download for printing" style={{ borderColor: '#513012', color: '#513012' }}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Download
          </Button>
          <Button
            onClick={() => handleToggleLocationActive(location)}
            disabled={togglingLocationId === location.id}
            size="sm"
            className="w-full text-xs"
            variant="outline"
            style={{ borderColor: location.is_active ? '#b45309' : '#15803d', color: location.is_active ? '#b45309' : '#15803d' }}
          >
            {location.is_active ? (
              <><Power className={`mr-1.5 h-3.5 w-3.5 ${togglingLocationId === location.id ? 'animate-pulse' : ''}`} /> Deactivate</>
            ) : (
              <><RotateCcw className={`mr-1.5 h-3.5 w-3.5 ${togglingLocationId === location.id ? 'animate-spin' : ''}`} /> Activate</>
            )}
          </Button>
          <Button
            onClick={() => handleDeleteTableQrPoster(location)}
            disabled={deletingQrType === type}
            size="sm"
            className="w-full text-xs"
            variant="outline"
            style={{ borderColor: '#dc2626', color: '#dc2626' }}
          >
            <Trash2 className={`mr-1.5 h-3.5 w-3.5 ${deletingQrType === type ? 'animate-pulse' : ''}`} />
            {deletingQrType === type ? 'Deleting…' : 'Delete QR'}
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

      <div className="px-4 sm:px-2 py-1 space-y-8 max-w-7xl mx-auto">
        <div>
         <h1 className="text-3xl font-bold dark:text-white" style={{ fontFamily: 'Georgia, serif' }}>QR Menu Codes</h1>
          <p className="text-sm text-secondary dark:text-white mt-1">
            First add your tables/rooms, then print one QR for the whole restaurant or a different QR for each table.
          </p>
          <ol className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-secondary/80">
            <li className="flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full text-white dark:text-white text-[10px] font-bold" style={{ background: '#b8936a' }}>1</span>
              Add your {locationLabelPlural}
            </li>
            <li aria-hidden className="text-secondary/40 dark:text-white">→</li>
            <li className="flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full text-white text-[10px] font-bold" style={{ background: '#b8936a' }}>2</span>
              Choose a QR type, generate &amp; print
            </li>
          </ol>
        </div>
<div className="mb-2 rounded-xl border-l-4 border-yellow-500 bg-yellow-50 p-4 sm:p-2 shadow-sm">
  <div className="flex items-start gap-3">
    <div className="mt-0.5">
      <AlertTriangle size={20} className="text-yellow-600" />
    </div>
    <div className="space-y-2">
      <p className="font-bold text-yellow-800 dark:text-white text-sm sm:text-base">
        ⚠️ Please read this carefully before generating QR codes:
      </p>
      
      <div className="space-y-1.5 text-sm text-yellow-900/90 dark:text-white">
        <p>
          <strong className="font-semibold">Restaurant QR</strong> is your main menu QR code. You can <strong>print it and place it on any table</strong> — the same QR code will work everywhere.
        </p>
        <p>
          However, if you create a <strong>Table-wise QR</strong>, it is <strong>only for that specific table</strong>. (For example: Do NOT place the "Table 1" QR on Table 2.)
        </p>
        <p className="pt-1 border-t border-yellow-200 mt-1">
          <strong className="font-semibold">Important:</strong> Even if you only generate a <strong>Restaurant QR</strong>, you must <strong>add your table names/numbers (e.g., Table 1, Table 2) beforehand</strong>. This allows customers to easily select and fix their table number when ordering.
        </p>
      </div>
    </div>
  </div>
</div>
        {qrError && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertTriangle size={16} className="shrink-0" />
            {qrError}
          </div>
        )}

        {/* ── STEP 1 — MANAGE TABLES / ROOMS ───────────────────────────── */}
       <section className="space-y-4">
  {/* Section heading */}
  <div className="flex items-start gap-3">
    <div
      className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white text-sm font-bold"
      style={{ background: '#513012' }}
    >
      1
    </div>

    <div>
      <h2 className="text-xl font-bold text-[#513012] dark:text-white" style={{ fontFamily: 'Georgia, serif' }}>
  Manage Your {locationLabelCap}s
</h2>

      <p className="text-sm text-secondary dark:text-white">
        Create your {locationLabelPlural} first. You can generate QR codes after your{' '}
        {locationLabelPlural} are ready.
      </p>
    </div>
  </div>

  {/* Two-column layout */}
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">

    {/* LEFT: Add Locations */}
    <Card className="border-accent h-full">
      <CardHeader>
        <CardTitle className="text-lgtext-[#513012] dark:text-white">
          Add {locationLabelCap}s
        </CardTitle>

        {usage && (
          <p className="text-xs text-gray-500 mt-1">
            {usage.used}
            {usage.limit != null ? `/${usage.limit}` : ''} {locationLabelPlural} used
            {usage.remaining != null && ` · ${usage.remaining} remaining`}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Single add */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3">
          <div className="flex-1 w-full">
            <label className="text-sm text-gray-600 mb-1 block">
              Add one {locationLabel} at a time
            </label>

           <input
  type="text"
  maxLength={30}
  value={tableNumberInput}
  onChange={(e) => setTableNumberInput(e.target.value)}
  onKeyDown={(e) => {
    if (e.key === 'Enter') handleTableGenerateClick();
  }}
  placeholder={isHotel ? 'e.g. 100A, 1001' : 'e.g. 1, 5, VIP, T99'}
  className="mt-1 w-full rounded-lg px-3 py-2 text-sm text-[#513012] dark:text-white"
  style={{
    border: '1px solid rgba(184,147,106,0.4)',
  }}
/></div>

          <Button
            onClick={handleTableGenerateClick}
            disabled={addingLocation || !restaurantId}
            size="lg"
            className="whitespace-nowrap"
            style={{ background: '#513012', color: 'white' }}
          >
            {addingLocation ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Adding…
              </>
            ) : (
              <>
                <Table2 className="mr-2 h-5 w-5" />
                Add {locationLabelCap}
              </>
            )}
          </Button>
        </div>

        <div className="pt-3 border-t border-gray-100">
          <label className="text-sm text-gray-600 mb-1 block">
            Or add multiple at once (comma or newline separated)
          </label>

        <textarea
  value={bulkInput}
  onChange={(e) => setBulkInput(e.target.value)}
  placeholder={isHotel ? '100A, 100B, 200A, VIP-1' : '1, 2, 5, VIP, T99'}
  rows={2}
  className="mt-1 w-full rounded-lg px-3 py-2 text-sm text-[#513012] dark:text-white"
  style={{
    border: '1px solid rgba(184,147,106,0.4)',
  }}
/>
<Button
  onClick={handleBulkAddLocations}
  disabled={generatingTable || !restaurantId || !bulkInput.trim()}
  size="sm"
  variant="outline"
  className="mt-2 text-[#513012] dark:text-white border-[#513012] dark:border-white"
>
  {generatingTable ? (
    <>
      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
      Adding…
    </>
  ) : (
    `Bulk Add ${locationLabelCap}s`
  )}
</Button>
        </div>

        <p className="text-xs text-gray-500">
          Creating a {locationLabel} does <strong>not</strong> create a QR code.
          You generate QR codes in Step 2.
        </p>

        {locationError && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
            {locationError}
          </p>
        )}
      </CardContent>
    </Card>

    {/* RIGHT: Your Locations */}
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-[#513012] dark:text-white">
          Your {locationLabelCap}s {!locationsLoading && `(${dineLocations.length})`}
        </CardTitle>
      </CardHeader>

      <CardContent>
        {locationsLoading && <TokenGridSkeleton />}

        {!locationsLoading && dineLocations.length === 0 && (
          <div className="text-center py-10 text-secondary">
            <Table2 className="mx-auto mb-3 h-12 w-12 opacity-30" />

            <p className="font-medium">
              No {locationLabelPlural} created yet.
            </p>

            <p className="text-xs mt-1">
              Create your {locationLabelPlural} first. QR codes can be generated afterward.
            </p>
          </div>
        )}

        <div className="divide-y divide-gray-100 max-h-[360px] overflow-y-auto overscroll-contain pr-1">
          {dineLocations.map((location) => (
            <div
              key={location.id}
              className="flex flex-wrap items-center gap-2 py-2.5"
            >
              <div className="flex-1 min-w-[150px]">
                {renamingId === location.id ? (
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRenameLocation(location);
                      if (e.key === 'Escape') cancelRename();
                    }}
                    maxLength={30}
                    className="w-full rounded-lg px-3 py-1.5 text-sm"
                    style={{
                      border: '1px solid #513012',
                      color: '#513012'
                    }}
                  />
                ) : (
                  <span
                    className="font-semibold text-sm"
                    style={{ color: '#513012' }}
                  >
                    {locationLabelCap} {location.label}
                  </span>
                )}
              </div>

            <span
  className={`text-xs px-2 py-0.5 rounded-full font-medium ${
    location.is_active
      ? 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-white'
      : 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300'
  }`}

              >
                {location.is_active ? 'Active' : 'Inactive'}
              </span>

              {renamingId === location.id ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => handleRenameLocation(location)}
                    style={{ background: '#513012', color: 'white' }}
                  >
                    Save
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={cancelRename}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => startRename(location)}
                    title={`Rename ${locationLabel}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleToggleLocationActive(location)}
                    disabled={togglingLocationId === location.id}
                    title={location.is_active ? 'Deactivate' : 'Activate'}
                  >
                    {location.is_active ? (
                      <Power className="h-3.5 w-3.5" />
                    ) : (
                      <RotateCcw className="h-3.5 w-3.5" />
                    )}
                  </Button>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDeleteLocation(location)}
                    title={`Delete ${locationLabel}`}
                    className="text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>

  </div>
</section>

        {/* ── STEP 2 — YOUR QR CODES ─────────────────────────────────── */}
        <section id="your-qr-codes" className="space-y-4 scroll-mt-24">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white text-sm font-bold" style={{ background: '#513012' }}>2</div>
            <div>
              <h2 className="text-xl font-bold text-[#513012] dark:text-white" style={{ fontFamily: 'Georgia, serif' }}>Your QR Codes</h2>
              <p className="text-sm text-secondary">Generate, download and print your QR codes.</p>
            </div>
          </div>

        <Tabs value={qrTab} onValueChange={(v) => setQrTab(v as 'restaurant' | 'tables')} className="w-full">
          <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: '#b8936a' }}>
            👇 Choose what to view
          </p>
          <TabsList
            className="group/tabs h-auto w-full flex-col sm:flex-row gap-2 p-2 rounded-2xl border-2 bg-[#fdf6ec]"
            style={{ borderColor: 'rgba(184,147,106,0.45)' }}
          >
            <TabsTrigger
  value="tables"
  className="group w-full sm:flex-1 min-w-0 flex items-center gap-2.5 sm:gap-3 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 text-left text-[#513012] transition-all hover:bg-[#f3e7d5] data-[state=active]:bg-[#513012] data-[state=active]:text-white data-[state=active]:shadow-md"
>
  <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-[#513012]/10 group-data-[state=active]:bg-white/20">
    <Table2 className="h-4 w-4 sm:h-5 sm:w-5" />
  </span>

  <span className="flex min-w-0 flex-1 flex-col items-start leading-tight">
    <span className="font-bold text-xs sm:text-sm">
      Table QR Codes
    </span>

    <span className="mt-0.5 text-[10px] sm:text-[11px] font-normal leading-snug opacity-70">
      One QR per table — the table is set automatically
    </span>
  </span>
</TabsTrigger>

<TabsTrigger
  value="restaurant"
  className="group w-full sm:flex-1 min-w-0 flex items-center gap-2.5 sm:gap-3 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 text-left text-[#513012] transition-all hover:bg-[#f3e7d5] data-[state=active]:bg-[#513012] data-[state=active]:text-white data-[state=active]:shadow-md"
>
  <span className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-[#513012]/10 group-data-[state=active]:bg-white/20">
    <QrCode className="h-4 w-4 sm:h-5 sm:w-5" />
  </span>

  <span className="flex min-w-0 flex-1 flex-col items-start leading-tight">
    <span className="font-bold text-xs sm:text-sm">
      Restaurant QR
    </span>

    <span className="mt-0.5 text-[10px] sm:text-[11px] font-normal leading-snug opacity-70">
      One QR for the whole restaurant — <br/>customer picks the table
    </span>
  </span>
</TabsTrigger>          </TabsList>

          <TabsContent value="restaurant" className="mt-4">
          <div className="grid grid-cols-1 gap-6">
          
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: '#513012' }}>
                <QrCode className="h-4 w-4 text-white" />
              </div>
              <h2 className="text-xl font-bold text-[#513012] dark:text-white" style={{  fontFamily: 'Georgia, serif' }}>Restaurant QR</h2>
            </div>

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

            <Card>
              <CardHeader>
                <CardTitle className="text-[#513012] dark:text-white">Your QR Codes {!loading && `(${restaurantTokens.length})`}</CardTitle>
              </CardHeader>
              <CardContent>
                {loading && <TokenGridSkeleton />}
                {!loading && restaurantTokens.length === 0 && (
                  <div className="text-center py-12 text-secondary">
                    <QrCode className="mx-auto mb-3 h-12 w-12 opacity-30" />
                    <p>No QR codes yet. Generate your first one above.</p>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">{restaurantTokens.map(renderRestaurantTokenCard)}</div>
              </CardContent>
            </Card>
          </div>

          </div>
          </TabsContent>

          <TabsContent value="tables" className="mt-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: '#513012' }}>
                <Table2 className="h-4 w-4 text-white" />
              </div>
              <h2 className="text-xl font-bold text-[#513012] dark:text-white" style={{ fontFamily: 'Georgia, serif' }}>{locationLabelCap} QR Codes</h2>
            </div>

            {/* Step 2 — pick which tables/rooms get a QR (explicit generation). */}
            <Card className="border-accent">
              <CardHeader>
                <CardTitle className="text-lg" style={{ color: '#513012' }}>
                  Select {locationLabelCap}s to Generate
                </CardTitle>
                <p className="text-sm text-secondary mt-1">
                  Pick one or more {locationLabelPlural}, then generate their QR codes. Each QR opens the menu with its {locationLabel} already set.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {locationsLoading && <TokenGridSkeleton />}

                {!locationsLoading && dineLocations.length === 0 && (
                  <div className="text-center py-8 text-secondary">
                    <Table2 className="mx-auto mb-3 h-12 w-12 opacity-30" />
                    <p className="font-medium">No {locationLabelPlural} yet.</p>
                    <p className="text-xs mt-1">Add your {locationLabelPlural} in Step 1 above first.</p>
                  </div>
                )}

                {!locationsLoading && dineLocations.length > 0 && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: '#b8936a' }} />
                        <input
                          type="text"
                          value={tableSearch}
                          onChange={(e) => { setTableSearch(e.target.value); setQrGridPage(1); }}
                          placeholder={`Search ${locationLabelPlural}…`}
                          className="w-full rounded-lg pl-9 pr-3 py-2 text-sm"
  style={{ border: '1px solid rgba(184,147,106,0.4)' }}
                        />
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={toggleSelectAllTables}
                          className="px-2.5 py-1.5 rounded-lg border font-semibold"
                          style={{ borderColor: '#513012', color: '#513012' }}
                        >
                          {visibleTables.length > 0 && visibleTables.every((l) => selectedTableIds.includes(l.id))
                            ? 'Clear'
                            : 'Select all'}
                        </button>
                        <button
                          type="button"
                          onClick={selectTablesMissingQr}
                          className="px-2.5 py-1.5 rounded-lg border font-semibold"
                          style={{ borderColor: '#b8936a', color: '#7a5c3a' }}
                        >
                          Without QR
                        </button>
                        <span className="text-gray-500 whitespace-nowrap">{selectedTableIds.length} selected</span>
                      </div>
                    </div>

                    {visibleTables.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-6">
                        No {locationLabelPlural} match “{tableSearch}”.
                      </p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto overscroll-contain pr-1">
                        {visibleTables.map((location) => {
                          const selected = selectedTableIds.includes(location.id);
                          const ready = hasGeneratedTableQr(location);
                          return (
                            <button
                              key={location.id}
                              type="button"
                              onClick={() => toggleTableSelected(location.id)}
                              aria-pressed={selected}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors ${
                                selected ? 'border-[#513012] bg-[#513012]' : 'border-gray-200 bg-white hover:border-[#b8936a]'
                              }`}
                            >
                              <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${selected ? 'border-white bg-white/20' : 'border-gray-300'}`}>
                                {selected && <Check className="h-3 w-3 text-white" />}
                              </span>
                              <span
                                className={`flex-1 truncate font-medium ${selected ? 'text-white' : ''}`}
                                style={selected ? undefined : { color: '#513012' }}
                              >
                                {locationLabelCap} {location.label}
                              </span>
                              {!location.is_active && (
                                <span className={`h-2 w-2 shrink-0 rounded-full ${selected ? 'bg-red-300' : 'bg-red-500'}`} title="Inactive" />
                              )}
                              {ready && (
                                <span className={`h-2 w-2 shrink-0 rounded-full ${selected ? 'bg-green-300' : 'bg-green-500'}`} title="QR ready" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
    <Button
  onClick={generateSelectedTableQrs}
  disabled={generatingTableQrs || selectedTableIds.length === 0}
  size="lg"
  className="w-full sm:w-auto disabled:opacity-100"
  style={{
    background: '#513012',
    color: (generatingTableQrs || selectedTableIds.length === 0) ? '#cbb89a' : 'white',
  }}
>
  {generatingTableQrs ? (
    <>
      <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Generating…
      {genProgress ? ` (${genProgress.done}/${genProgress.total})` : ''}
    </>
  ) : (
    <><QrCode className="mr-2 h-5 w-5" /> Generate QR for Selected ({selectedTableIds.length})</>
  )}
</Button>
                      <p className="text-xs text-gray-500">
                        <span className="inline-block h-2 w-2 rounded-full bg-green-500 align-middle mr-1" /> QR already generated{' '}
                        <span className="inline-block h-2 w-2 rounded-full bg-red-500 align-middle mx-1" /> {locationLabelCap} inactive
                      </p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Only tables/rooms whose QR has actually been generated appear here. */}
            {!locationsLoading && (
              <Card>
                <CardHeader>
                  <CardTitle style={{ color: '#513012' }}>
                    Your {locationLabelCap} QR Codes ({generatedTableCount})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {generatedTableCount === 0 ? (
                    <div className="text-center py-12 text-secondary">
                      <QrCode className="mx-auto mb-3 h-12 w-12 opacity-30" />
                      <p>No {locationLabel} QR codes yet.</p>
                      <p className="text-xs mt-1">Select {locationLabelPlural} above and click Generate.</p>
                    </div>
                  ) : generatedTables.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-8">
                      No generated {locationLabelPlural} match “{tableSearch}”.
                    </p>
                  ) : (
                    <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[600px] overflow-y-auto overscroll-contain pr-1 pb-1">
                      {pagedGeneratedTables.map(renderTableQRCard)}
                    </div>
                    <TablePagination
                      page={qrGridViewPage}
                      totalPages={qrGridTotalPages}
                      totalCount={generatedTables.length}
                      rangeStart={qrGridRangeStart}
                      rangeEnd={qrGridRangeEnd}
                      onPage={setQrGridPage}
                    />
                    </>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
          </TabsContent>
        </Tabs>
        </section>
      </div>
    </>
  );
}

function TokenGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4">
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