'use client';

/**
 * Client for the shared waiter-call queue.
 *
 * A waiter call used to be a notification and nothing else: it showed on every
 * dashboard with no way to say "I am going", so two people walked to the same
 * table — or nobody did. These helpers work against the one record every
 * dashboard shares, including the atomic claim that decides who is going.
 */

import { apiFetch } from './api';
import { extractApiError } from './orderWorkflow';

export type WaiterCallStatus = 'open' | 'acknowledged' | 'cancelled' | string;

export interface WaiterCall {
  id: number;
  public_id: string;
  order_id: number | null;
  table_number: string | null;
  room_number: string | null;
  place_label: string;
  source: 'customer' | 'kitchen' | 'staff' | string;
  status: WaiterCallStatus;
  message: string;
  acknowledged_by: number | null;
  acknowledged_by_name: string;
  acknowledged_at: string | null;
  expires_at: string | null;
  created_on: string;
  waiting_seconds: number;
}

/** What the guest's own page is allowed to know about their call. */
export interface PublicWaiterCall {
  id: string;
  status: WaiterCallStatus;
  place_label: string;
  acknowledged_by_name: string;
  acknowledged_at: string | null;
  expires_at: string | null;
  created_on: string;
}

export interface WaiterCallBoard {
  count: number;
  open: WaiterCall[];
  /** Calls somebody claimed in the last few minutes — "already handled by X". */
  answered: WaiterCall[];
  server_now: string;
}

export interface AcknowledgeResult {
  /** True when *this* caller owns the call now (or already did). */
  claimed: boolean;
  detail: string;
  call: WaiterCall;
}

const API = process.env.NEXT_PUBLIC_API_URL;

/** Open + recently answered calls for the signed-in user's restaurant(s). */
export async function fetchWaiterCalls(): Promise<WaiterCallBoard> {
  const res = await apiFetch('/api/v1/admin/waiter-calls/');
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(extractApiError(data, `Could not load waiter calls (${res.status}).`));
  }
  return res.json();
}

/**
 * Claim a call.
 *
 * A 409 is a normal, expected outcome — somebody else pressed the button first
 * — so it comes back as `claimed: false` with their name rather than as an
 * error. That message is exactly what the board shows as "already going".
 */
export async function acknowledgeWaiterCall(callId: number): Promise<AcknowledgeResult> {
  const res = await apiFetch(`/api/v1/admin/waiter-calls/${callId}/acknowledge/`, {
    method: 'POST',
  });
  const data = await res.json().catch(() => null);
  if (res.ok || res.status === 409) {
    return {
      claimed: Boolean(data?.claimed),
      detail: String(data?.detail ?? ''),
      call: data?.call as WaiterCall,
    };
  }
  throw new Error(extractApiError(data, `Could not take this call (${res.status}).`));
}

/**
 * Follow one call from the guest's page, by the capability id handed out when
 * the call was raised. Unauthenticated on purpose — QR guests have no account.
 */
export async function fetchPublicWaiterCall(publicId: string): Promise<PublicWaiterCall> {
  const res = await fetch(
    `${API}/api/v1/waiter-calls/${encodeURIComponent(publicId)}/`,
    { cache: 'no-store' },
  );
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(extractApiError(data, `Could not check the waiter call (${res.status}).`));
  }
  return res.json();
}

/** "Table 7 · waiting 3 min" — the line every board shows for a call. */
export function waitingLabel(call: WaiterCall, now: number = Date.now()): string {
  const started = call.created_on ? new Date(call.created_on).getTime() : now;
  const mins = Math.max(0, Math.floor((now - started) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `waiting ${mins} min`;
  const hours = Math.floor(mins / 60);
  return `waiting ${hours}h`;
}

/** Who is going, as the other dashboards word it. */
export function responderLabel(call: WaiterCall): string {
  return call.acknowledged_by_name || 'Someone';
}
