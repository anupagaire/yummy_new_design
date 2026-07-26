'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch } from '@/lib/api';
import { useRequirePermission } from '@/hooks/usePermission';
import { Download, QrCode, RefreshCw, AlertTriangle, X, Table2 } from 'lucide-react';
import QRCode from 'react-qr-code';
import SubscriptionGuard from '@/components/restaurant-admin/SubscriptionGuard';
import { useAuth } from '@/context/AuthContext';
const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://yummynepal.com';
import { Skeleton } from '@/components/ui/skeleton'

interface MenuToken {
  id: number;
  restaurant: number;
  raw_token?: string;
  menu_url?: string;
  table_number?: number | null;
  photos: { id: number; photo_url: string }[];
  is_active: boolean;
  expires_at: string | null;
  created_on: string;
}

interface LocalTableQR {
  tableNumber: number;
  menuUrl: string;
  createdOn: string;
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

function ModeSelectionScreen({ onSelect }: { onSelect: (mode: 'table' | 'restaurant') => void }) {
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
            Separate QR per table
          </h3>
          <p className="text-sm text-gray-600">
            Each table gets its own QR, so orders auto-tag with the table number.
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

  // ── table-wise state (LOCAL, not backend tokens) ──
  const [localTableQRs, setLocalTableQRs] = useState<LocalTableQR[]>([]);
  const [activeTab, setActiveTab] = useState<TabKey>('restaurant');
  const [tableNumberInput, setTableNumberInput] = useState('');
  const [showTableConfirm, setShowTableConfirm] = useState(false);
  const [generatingTable, setGeneratingTable] = useState(false);

  // ── NEW: which QR mode the admin has chosen for this restaurant ──
  const [qrMode, setQrMode] = useState<'table' | 'restaurant' | null>(null);

  const { profile } = useAuth();

  useRequirePermission('menuSettings');

  useEffect(() => {
    if (profile?.restaurant) setRestaurantId(profile.restaurant);
  }, [profile]);

  const fetchTokens = async () => {
    try {
      const res = await apiFetch('/api/v1/menu-tokens/my_tokens/');
      if (!res.ok) {
        setTokens([]);
        return;
      }
      const data = await res.json();
      const list: MenuToken[] = Array.isArray(data) ? data : data.results ?? [];
      setTokens(list);
    } catch (err) {
      setTokens([]);
    } finally {
      setLoading(false);
    }
  };

  // ── load locally-tracked table QRs from localStorage ──
  const loadLocalTableQRs = (rid: number) => {
    try {
      const raw = localStorage.getItem(LOCAL_TABLE_QRS_KEY(rid));
      setLocalTableQRs(raw ? JSON.parse(raw) : []);
    } catch {
      setLocalTableQRs([]);
    }
  };

  const saveLocalTableQRs = (rid: number, list: LocalTableQR[]) => {
    localStorage.setItem(LOCAL_TABLE_QRS_KEY(rid), JSON.stringify(list));
    setLocalTableQRs(list);
  };

  useEffect(() => {
    if (restaurantId !== null) {
      fetchTokens();
      loadLocalTableQRs(restaurantId);

      // NEW: restore previously chosen QR mode, if any.
      const savedMode = localStorage.getItem(LOCAL_QR_MODE_KEY(restaurantId));
      if (savedMode === 'table' || savedMode === 'restaurant') {
        setQrMode(savedMode);
        setActiveTab(savedMode);
      }
    } else {
      setLoading(false);
    }
  }, [restaurantId]);

  // Restaurant-wide tokens = backend tokens (no table_number, real DB rows)
  const restaurantTokens = tokens;

  // const getMenuUrl = (tokenItem: MenuToken): string => {
  //   if (tokenItem.menu_url?.includes('/menu/')) return tokenItem.menu_url;
  //   if (tokenItem.raw_token) return `${window.location.origin}/menu/${restaurantId}?token=${tokenItem.raw_token}`;
  //   const saved = localStorage.getItem(`qr_token_url_${tokenItem.id}`);
  //   if (saved) return saved;
  //   return `${window.location.origin}/menu/${restaurantId}?token=${tokenItem.id}`;
  // };
const getMenuUrl = (tokenItem: MenuToken): string => {
    if (tokenItem.menu_url?.includes('/menu/')) return tokenItem.menu_url;
    if (tokenItem.raw_token) return `${BASE_URL}/menu/${restaurantId}?token=${tokenItem.raw_token}`;   // ✅ badliyo
    const saved = localStorage.getItem(`qr_token_url_${tokenItem.id}`);
    if (saved) return saved;
    return `${BASE_URL}/menu/${restaurantId}?token=${tokenItem.id}`;   // ✅ badliyo
};
  const handleGenerateClick = () => {
    setShowConfirm(true);
  };

  const handleConfirmedGenerate = async () => {
    setShowConfirm(false);
    if (!restaurantId) return;
    setGenerating(true);
    try {
      await generateBaseToken();
      await fetchTokens();
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to generate QR token. Please try again.');
    } finally {
      setGenerating(false);
    }
  };
// const handleConfirmedGenerate = async () => {
//     setShowConfirm(false);
//     if (!restaurantId) return;
//     setGenerating(true);
//     try {
//       if (tokens.length > 0) {
//         // ✅ Token पहिले नै छ — backend मा नयाँ token नबनाउने, existing image मात्र regenerate
//         const existing = tokens[0];
//         const frontendMenuUrl = getMenuUrl(existing);
//         await saveQRImageForToken({ ...existing, menu_url: frontendMenuUrl }, false);
//       } else {
//         // ✅ पहिलो पटक मात्र नयाँ token
//         await generateBaseToken();
//       }
//       await fetchTokens();
//     } catch (err) {
//       console.error(err);
//       alert(err instanceof Error ? err.message : 'Failed to generate QR token. Please try again.');
//     } finally {
//       setGenerating(false);
//     }
// };
  // ── Get (or create) the single restaurant token that all table QRs reuse ──
  const getOrCreateBaseToken = async (): Promise<MenuToken> => {
    if (tokens.length > 0) return tokens[0];
    const newToken = await generateBaseToken();
    return newToken;
  };

  const generateBaseToken = async (): Promise<MenuToken> => {
    if (!restaurantId) throw new Error('Restaurant not loaded yet.');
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
      throw new Error(message);
    }

    const newToken: MenuToken = await res.json();
    const frontendMenuUrl = `${BASE_URL}/menu/${restaurantId}?token=${newToken.raw_token}`;
    localStorage.setItem(`qr_token_url_${newToken.id}`, frontendMenuUrl);

    await saveQRImageForToken({ ...newToken, menu_url: frontendMenuUrl }, false);
    setTokens((prev) => [...prev, newToken]);
    return newToken;
  };

  // ── table-wise generate — reuses the SAME base token, just varies table_number in the URL ──
  const handleTableGenerateClick = () => {
    if (!tableNumberInput || Number(tableNumberInput) <= 0) {
      alert('Please enter a valid table count.');
      return;
    }
    setShowTableConfirm(true);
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

 const handleConfirmedTableGenerate = async () => {
    setShowTableConfirm(false);
    if (!restaurantId) return;
    const tableCount = Number(tableNumberInput);

    const base = await getOrCreateBaseToken();
    const baseMenuUrl = getMenuUrl(base);

    // ✅ purano broken (token=undefined) entries lai automatically clean garने
    const cleanedExisting = localTableQRs.filter((t) => !t.menuUrl.includes('token=undefined'));
    const existingTableNumbers = new Set(cleanedExisting.map((t) => t.tableNumber));

    setGeneratingTable(true);
    try {
      const updated = [...cleanedExisting];

      for (let tableNum = 1; tableNum <= tableCount; tableNum++) {
        if (existingTableNumbers.has(tableNum)) continue;

        const menuUrl = `${baseMenuUrl}&table_number=${tableNum}`;
        const entry: LocalTableQR = {
          tableNumber: tableNum,
          menuUrl,
          createdOn: new Date().toISOString(),
        };
        updated.push(entry);
        await saveQRImageForLocalTable(entry, base.id);
      }

      updated.sort((a, b) => a.tableNumber - b.tableNumber);
      saveLocalTableQRs(restaurantId, updated);
      setTableNumberInput('');
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Failed to generate table QR codes. Please try again.');
    } finally {
      setGeneratingTable(false);
    }
  };
  // ── Renders a QR for a given URL off-screen, converts to PNG, and (optionally)
  // uploads it as a photo tied to the base token id. Table QR photos are tagged
  // in the alt text with the table number for identification. ──
  const saveQRImageForToken = async (token: MenuToken, _unused = true): Promise<void> => {
    return new Promise((resolve) => {
      const menuUrl = token.menu_url!;
      const CANVAS_SIZE = 400;
      const tempDiv = document.createElement('div');
      tempDiv.style.position = 'fixed';
      tempDiv.style.left = '-9999px';
      tempDiv.style.top = '-9999px';
      document.body.appendChild(tempDiv);

      const { createRoot } = require('react-dom/client');
      const root = createRoot(tempDiv);
      root.render(<QRCode value={menuUrl} size={CANVAS_SIZE} bgColor="#ffffff" fgColor="secondary" />);

      setTimeout(() => {
        const svgNode = tempDiv.querySelector('svg');
        if (!svgNode) {
          root.unmount();
          document.body.removeChild(tempDiv);
          resolve();
          return;
        }
        const svgData = new XMLSerializer().serializeToString(svgNode);
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const svgUrl = URL.createObjectURL(svgBlob);
        const canvas = document.createElement('canvas');
        canvas.width = CANVAS_SIZE;
        canvas.height = CANVAS_SIZE;
        const ctx = canvas.getContext('2d')!;
        const img = new Image();
        img.onload = async () => {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
          ctx.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
          URL.revokeObjectURL(svgUrl);
          root.unmount();
          document.body.removeChild(tempDiv);

          canvas.toBlob(async (blob) => {
            if (!blob) { resolve(); return; }
            try {
              const formData = new FormData();
              formData.append('object_id', String(token.id));
              formData.append('type', 'qr');
              formData.append('photo', blob, `qr-${token.id}.png`);
              formData.append('purpose', 'qr');
              formData.append('alt', `QR Token #${token.id}`);
              formData.append('id', String(token.id));
              await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });
            } catch (e) {
              console.warn('QR photo upload error:', e);
            }
            resolve();
          }, 'image/png');
        };
        img.onerror = () => {
          root.unmount();
          document.body.removeChild(tempDiv);
          resolve();
        };
        img.src = svgUrl;
      }, 100);
    });
  };


 const saveQRImageForLocalTable = async (entry: LocalTableQR, baseTokenId: number): Promise<void> => {
  return new Promise((resolve) => {
    const CANVAS_SIZE = 400;
    const tempDiv = document.createElement('div');
    tempDiv.style.position = 'fixed';
    tempDiv.style.left = '-9999px';
    tempDiv.style.top = '-9999px';
    document.body.appendChild(tempDiv);

    const { createRoot } = require('react-dom/client');
    const root = createRoot(tempDiv);
    root.render(<QRCode value={entry.menuUrl} size={CANVAS_SIZE} bgColor="#ffffff" fgColor="secondary" />);

    setTimeout(() => {
      const svgNode = tempDiv.querySelector('svg');
      if (!svgNode) {
        root.unmount();
        document.body.removeChild(tempDiv);
        resolve();
        return;
      }
      const svgData = new XMLSerializer().serializeToString(svgNode);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      const canvas = document.createElement('canvas');
      canvas.width = CANVAS_SIZE;
      canvas.height = CANVAS_SIZE;
      const ctx = canvas.getContext('2d')!;
      const img = new Image();
      img.onload = async () => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        ctx.drawImage(img, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
        URL.revokeObjectURL(svgUrl);
        root.unmount();
        document.body.removeChild(tempDiv);

        canvas.toBlob(async (blob) => {
          if (!blob) { resolve(); return; }
          try {
            const formData = new FormData();
            formData.append('object_id', String(baseTokenId));
            formData.append('type', 'qr');
            formData.append('photo', blob, `qr-table-${entry.tableNumber}.png`);
            formData.append('purpose', 'qr');
            formData.append('alt', `QR Table #${entry.tableNumber}`);   // ✅ table number ले पहिचान हुने
            formData.append('id', String(baseTokenId));
            await apiFetch('/api/v1/photo/', { method: 'POST', body: formData });
          } catch (e) {
            console.warn('Table QR photo upload error:', e);
          }
          resolve();
        }, 'image/png');
      };
      img.onerror = () => {
        root.unmount();
        document.body.removeChild(tempDiv);
        resolve();
      };
      img.src = svgUrl;
    }, 100);
  });
};

  const downloadQR = (svgElementId: string, filename: string, tableNumber?: number) => {
    const svgEl = document.getElementById(svgElementId) as SVGSVGElement | null;
    if (!svgEl) return;

    const CANVAS_W = 600;
    const CANVAS_H = 780; // fits the instruction line + two-line footer
    const QR_SIZE = 380;
    const QR_X = (CANVAS_W - QR_SIZE) / 2;
    const QR_Y = 175;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);

    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d')!;

    const img = new Image();
    img.onload = () => {
      // ── Background ──
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = '#513012';
      ctx.fillRect(0, 0, CANVAS_W, 8);
      ctx.fillRect(0, CANVAS_H - 8, CANVAS_W, 8);

      // ── Decorative corner icons (fork & knife) ──
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.font = '26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🍴', 45, 50);
      ctx.fillText('🍴', CANVAS_W - 45, 50);
      ctx.fillText('🍴', 45, CANVAS_H - 45);
      ctx.fillText('🍴', CANVAS_W - 45, CANVAS_H - 45);
      ctx.restore();

      // ── Header: table number (big) or restaurant name ──
      ctx.fillStyle = '#513012';
      ctx.textAlign = 'center';
      if (tableNumber) {
        ctx.font = 'bold 44px Georgia, serif';
        ctx.fillText(`Table ${tableNumber}`, CANVAS_W / 2, 65);
        ctx.font = '18px Georgia, serif';
        ctx.fillStyle = '#9a7458';
        ctx.fillText(restaurantName || 'Restaurant Menu', CANVAS_W / 2, 95);
      } else {
        ctx.font = 'bold 34px Georgia, serif';
        ctx.fillText(restaurantName || 'Restaurant Menu', CANVAS_W / 2, 65);
      }

      // ── Divider ──
      ctx.strokeStyle = '#d4b896';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(60, 112);
      ctx.lineTo(CANVAS_W - 60, 112);
      ctx.stroke();

      // ── "Scan to view menu" instruction ──
      ctx.fillStyle = '#7a5c3a';
      ctx.font = 'italic 16px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('📱 Scan to view menu', CANVAS_W / 2, 145);

      // ── QR box ──
      const padding = 16;
      roundRect(ctx, QR_X - padding, QR_Y - padding, QR_SIZE + padding * 2, QR_SIZE + padding * 2, 16);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(81,48,18,0.15)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 4;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.drawImage(img, QR_X, QR_Y, QR_SIZE, QR_SIZE);

      // ── Bottom divider ──
      const bottomLineY = QR_Y + QR_SIZE + 60;
      ctx.strokeStyle = '#d4b896';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(60, bottomLineY);
      ctx.lineTo(CANVAS_W - 60, bottomLineY);
      ctx.stroke();

      // ── Footer: Powered by YummyNepal ──
      ctx.fillStyle = '#513012';
      ctx.font = 'bold 16px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Powered by YummyNepal', CANVAS_W / 2, bottomLineY + 35);

      ctx.fillStyle = '#9a7458';
      ctx.font = '13px Georgia, serif';
      ctx.fillText('yummynepal.com', CANVAS_W / 2, bottomLineY + 58);

      const link = document.createElement('a');
      link.download = filename;
      link.href = canvas.toDataURL('image/png');
      link.click();
      URL.revokeObjectURL(svgUrl);
    };
    img.src = svgUrl;
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-NP', { year: 'numeric', month: 'short', day: 'numeric' });

  const renderRestaurantTokenCard = (token: MenuToken) => {
    const menuUrl = getMenuUrl(token);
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
              <QRCode id={`qr-svg-${token.id}`} value={menuUrl} size={180} bgColor="#ffffff" fgColor="secondary" />
            </div>
          </div>
          <div className="px-4 pb-2">
            <p className="text-xs text-center text-secondary italic">Secure QR — scan to open menu</p>
            <p className="text-xs text-center mt-1" style={{ color: '#c0a080' }}>Created {formatDate(token.created_on)}</p>
          </div>
          <div className="px-4 pb-4 pt-2">
            <Button
              onClick={() => downloadQR(`qr-svg-${token.id}`, `QR-Token-${token.id}.png`)}
              className="w-full"
              variant="outline"
              style={{ borderColor: '#513012', color: '#513012' }}
            >
              <Download className="mr-2 h-4 w-4" />
              Download for Printing
            </Button>
          </div>
        </div>
      </SubscriptionGuard>
    );
  };

  const renderTableQRCard = (entry: LocalTableQR) => {
    const svgId = `qr-svg-table-${entry.tableNumber}`;
    return (
      <SubscriptionGuard key={entry.tableNumber}>
        <div className="rounded-2xl overflow-hidden border flex flex-col" style={{ borderColor: 'rgba(184,147,106,0.3)', background: '#fffdf8' }}>
          <div className="px-4 py-3 flex items-center justify-between" style={{ background: '#513012' }}>
            <span className="text-white font-semibold text-sm" style={{ fontFamily: 'Georgia, serif' }}>
              Table {entry.tableNumber}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-400 text-green-900">Active</span>
          </div>
          <div className="flex justify-center items-center p-6 bg-white">
            <div className="p-3 rounded-xl" style={{ border: '2px solid rgba(184,147,106,0.25)', background: 'white' }}>
              <QRCode id={svgId} value={entry.menuUrl} size={180} bgColor="#ffffff" fgColor="secondary" />
            </div>
          </div>
          <div className="px-4 pb-2">
            <p className="text-xs text-center text-secondary italic">Secure QR — Table {entry.tableNumber} orders</p>
            <p className="text-xs text-center mt-1" style={{ color: '#c0a080' }}>Created {formatDate(entry.createdOn)}</p>
          </div>
          <div className="px-4 pb-4 pt-2">
            <Button
              onClick={() => downloadQR(svgId, `QR-Table-${entry.tableNumber}.png`, entry.tableNumber)}
              className="w-full"
              variant="outline"
              style={{ borderColor: '#513012', color: '#513012' }}
            >
              <Download className="mr-2 h-4 w-4" />
              Download for Printing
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
          tokenCount={localTableQRs.length}
          tableLabel={`Table ${tableNumberInput}`}
          onConfirm={handleConfirmedTableGenerate}
          onCancel={() => setShowTableConfirm(false)}
        />
      )}

      <div className="px-4 sm:px-6 py-8 space-y-8 max-w-3xl mx-auto">
        <div>
          <h1 className="text-3xl font-bold" style={{ color: '#513012', fontFamily: 'Georgia, serif' }}>QR Menu Codes</h1>
          <p className="text-sm text-secondary mt-1">
            Generate QR codes for your restaurant or per table. Customers scan to view your menu instantly.
          </p>
        </div>

        {/* NEW: ask the admin which mode they want before showing any generation UI */}
        {qrMode === null && <ModeSelectionScreen onSelect={handleSelectMode} />}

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
                  <><Table2 className="h-4 w-4" /> Table-wise QR</>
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
                    <CardTitle className="text-lg" style={{ color: '#513012' }}>Generate QR for Tables</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="flex-1 w-full">
                      <label className="text-sm text-gray-600 mb-1 block">
                        Enter how many tables you have — QR codes will be generated for Table 1 through Table {tableNumberInput || 'N'}.
                        Tables that already have a QR will be skipped automatically.
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={tableNumberInput}
                        onChange={(e) => setTableNumberInput(e.target.value)}
                        placeholder="e.g. 10 (for 10 tables)"
                        className="mt-2 w-full sm:w-40 rounded-lg px-3 py-2 text-sm"
                        style={{ border: '1px solid rgba(184,147,106,0.4)', color: '#513012' }}
                      />
                    </div>
                    <Button
                      onClick={handleTableGenerateClick}
                      disabled={generatingTable || !restaurantId}
                      size="lg"
                      className="whitespace-nowrap"
                      style={{ background: '#513012', color: 'white' }}
                    >
                      {generatingTable ? (<><RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Generating…</>) : (<><Table2 className="mr-2 h-5 w-5" /> Generate Table QR</>)}
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle style={{ color: '#513012' }}>Table QR Codes {!loading && `(${localTableQRs.length})`}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {loading && <TokenGridSkeleton />}
                    {!loading && localTableQRs.length === 0 && (
                      <div className="text-center py-12 text-secondary">
                        <Table2 className="mx-auto mb-3 h-12 w-12 opacity-30" />
                        <p>No table QR codes yet. Enter a table number above to generate one.</p>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">{localTableQRs.map(renderTableQRCard)}</div>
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