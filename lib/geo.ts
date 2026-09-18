// lib/geo.ts
//
// QR location binding: customers must be near the restaurant to place QR
// (dine-in) orders, so a photographed QR code can't be reused from home.
// This module gets the customer's coordinates:
//   1. GPS via navigator.geolocation (preferred — accurate)
//   2. IP-based fallback (free, no-key services) when GPS is denied/unavailable
// The menu page sends the result with the order payload; the server is the
// source of truth for the radius check.

export interface CustomerCoords {
  latitude: number | null;
  longitude: number | null;
  source: 'gps' | 'ip' | 'none';
}

// No-key, CORS-enabled IP geolocation endpoints (tried in order). Swap or
// extend this list if a provider changes its terms.
const IP_GEO_URLS = [
  'https://ipwho.is/',
  'https://ipapi.co/json/',
];

function getGpsCoords(timeoutMs = 8000): Promise<CustomerCoords> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({ latitude: null, longitude: null, source: 'none' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: parseFloat(pos.coords.latitude.toFixed(6)),
          longitude: parseFloat(pos.coords.longitude.toFixed(6)),
          source: 'gps',
        }),
      () => resolve({ latitude: null, longitude: null, source: 'none' }),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 5 * 60 * 1000 },
    );
  });
}

async function getIpCoords(): Promise<CustomerCoords> {
  for (const url of IP_GEO_URLS) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const data = await res.json();
      const lat = Number(data.latitude);
      const lng = Number(data.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0) {
        return { latitude: parseFloat(lat.toFixed(6)), longitude: parseFloat(lng.toFixed(6)), source: 'ip' };
      }
    } catch {
      // Try the next provider.
    }
  }
  return { latitude: null, longitude: null, source: 'none' };
}

/** Best-effort customer coordinates: GPS first, then IP fallback. */
export async function getCustomerCoords(): Promise<CustomerCoords> {
  const gps = await getGpsCoords();
  if (gps.source === 'gps') return gps;
  return getIpCoords();
}

export interface QrLocationCheck {
  enabled: boolean;
  inside: boolean;
  distance_m: number | null;
  radius_m: number | null;
}

/** Pre-check whether the device is inside the restaurant's QR radius. */
export async function checkQrLocation(
  token: string,
  lat: number,
  lng: number,
): Promise<QrLocationCheck | null> {
  const API = process.env.NEXT_PUBLIC_API_URL;
  try {
    const res = await fetch(`${API}/api/v1/orders/location-check/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        latitude: String(lat),
        longitude: String(lng),
      }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}