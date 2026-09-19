// ─── Shared types for the inventory module (backend: /api/v1/inventory/*) ───

import { getErrorMessage } from './errors';

export interface Unit {
  id: number;
  name: string;
  abbreviation: string;
  is_active: boolean;
  created_on: string;
}

export interface UnitConversion {
  id: number;
  from_unit: number;
  from_unit_name: string;
  to_unit: number;
  to_unit_name: string;
  factor: string;
  is_active: boolean;
}

export interface Category {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
  item_count: number;
}

export interface InventoryItem {
  id: number;
  name: string;
  sku: string;
  barcode: string;
  category: number | null;
  category_name: string | null;
  preferred_supplier: number | null;
  preferred_supplier_name: string | null;
  stock_unit: number;
  stock_unit_name: string;
  purchase_unit: number | null;
  purchase_unit_name: string;
  conversion_factor: string;
  minimum_stock: string | null;
  reorder_level: string | null;
  maximum_stock: string | null;
  default_cost: string | null;
  track_batches: boolean;
  is_active: boolean;
  created_on: string;
}

export interface Supplier {
  id: number;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  tax_id: string;
  notes: string;
  is_active: boolean;
  created_on: string;
}

export interface POItem {
  id: number;
  item: number;
  item_name: string;
  purchase_unit: number | null;
  purchase_unit_name: string;
  quantity: string;
  unit_cost: string;
  received_quantity: string;
  outstanding_quantity: string;
  line_total: string;
  note: string;
}

export interface PurchaseOrder {
  id: number;
  po_number: string;
  supplier: number;
  supplier_name: string;
  status: string;
  expected_date: string | null;
  supplier_reference: string;
  notes: string;
  items: POItem[];
  created_on: string;
  submitted_at: string | null;
  approved_at: string | null;
  received_at: string | null;
  cancelled_at: string | null;
  closed_at: string | null;
}

export interface ReceiptItem {
  id: number;
  purchase_order_item: number;
  item: number;
  item_name: string;
  purchase_unit_name: string;
  quantity: string;
  rejected_quantity: string;
  accepted_quantity: string;
  unit_cost: string;
  note: string;
}

export interface PurchaseReceipt {
  id: number;
  receipt_number: string;
  purchase_order: number;
  purchase_order_number: string;
  supplier: number;
  supplier_name: string;
  supplier_invoice_number: string;
  received_by: number | null;
  received_by_name: string | null;
  received_at: string;
  notes: string;
  items: ReceiptItem[];
  created_on: string;
}

export interface RecipeItem {
  id: number;
  item: number;
  item_name: string;
  quantity: string;
  stock_unit_name: string;
}

export interface Recipe {
  id: number;
  menu: number;
  menu_name: string;
  is_active: boolean;
  items: RecipeItem[];
  created_on: string;
}

export interface Wastage {
  id: number;
  item: number;
  item_name: string;
  stock_unit_name: string;
  quantity: string;
  reason: string;
  reason_label: string;
  status: string;
  status_label: string;
  note: string;
  created_by: number | null;
  created_by_name: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  rejection_reason: string;
  created_on: string;
}

export interface StockCountItem {
  id: number;
  item: number;
  item_name: string;
  stock_unit_name: string;
  system_quantity: string;
  physical_quantity: string | null;
  variance: string | null;
  note: string;
}

export interface StockCount {
  id: number;
  count_number: string;
  status: string;
  note: string;
  items: StockCountItem[];
  created_by: number | null;
  created_by_name: string | null;
  created_on: string;
  submitted_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  completed_at: string | null;
  rejection_reason: string;
}

export interface TransferItem {
  id: number;
  item: number;
  item_name: string;
  stock_unit_name: string;
  quantity: string;
  received_quantity: string;
  outstanding_quantity: string;
  note: string;
}

export interface StockTransfer {
  id: number;
  transfer_number: string;
  restaurant: number;
  source_name: string;
  destination: number;
  destination_name: string;
  status: string;
  note: string;
  items: TransferItem[];
  created_on: string;
}

export interface StockBalance {
  id: number;
  item: number;
  item_name: string;
  sku: string;
  category_name: string | null;
  stock_unit_name: string;
  quantity: string;
  average_cost: string;
  stock_value: string;
  minimum_stock: string | null;
  reorder_level: string | null;
  is_low: boolean;
  last_transaction_at: string | null;
}

export interface Txn {
  id: number;
  created_on: string;
  item: number;
  item_name: string;
  stock_unit_name: string;
  transaction_type: string;
  transaction_type_label: string;
  quantity: string;
  unit_cost: string | null;
  total_cost: string | null;
  balance_after: string;
  note: string;
  actor_name: string | null;
  batch: number | null;
  batch_number: string;
}

export interface Batch {
  id: number;
  item: number;
  item_name: string;
  stock_unit_name: string;
  batch_number: string;
  expiry_date: string | null;
  quantity: string;
  unit_cost: string | null;
  received_at: string;
}

export interface MenuBrief {
  id: number;
  name: string;
  /** False for an unpublished dish — it cannot own a recipe. */
  status?: boolean;
}

export interface BranchBrief {
  id: number;
  name: string;
}

export interface AuditEntry {
  id: number;
  timestamp: string | null;
  actor_name: string | null;
  action: string; // 'create' | 'update' | 'delete' | 'access'
  model: string | null;
  object_repr: string;
  object_pk: string;
  changes: Record<string, [unknown, unknown]> | null;
}

export interface ReportResponse<T = any> {
  type: string;
  summary: Record<string, any>;
  rows: T[];
}

export const TXN_TYPES: { value: string; label: string }[] = [
  { value: 'opening_balance', label: 'Opening Balance' },
  { value: 'purchase', label: 'Purchase' },
  { value: 'sale_consumption', label: 'Sale / Consumption' },
  { value: 'wastage', label: 'Wastage' },
  { value: 'adjustment_in', label: 'Adjustment In' },
  { value: 'adjustment_out', label: 'Adjustment Out' },
  { value: 'transfer_in', label: 'Transfer In' },
  { value: 'transfer_out', label: 'Transfer Out' },
  { value: 'return_to_supplier', label: 'Return to Supplier' },
  { value: 'customer_return', label: 'Customer Return' },
  { value: 'production_in', label: 'Production In' },
  { value: 'production_out', label: 'Production Out' },
];

export const AUDIT_MODELS: { value: string; label: string }[] = [
  { value: 'unit', label: 'Units' },
  { value: 'unitconversion', label: 'Unit Conversions' },
  { value: 'inventorycategory', label: 'Categories' },
  { value: 'inventoryitem', label: 'Items' },
  { value: 'supplier', label: 'Suppliers' },
  { value: 'supplieritem', label: 'Supplier Items' },
  { value: 'purchaseorder', label: 'Purchase Orders' },
  { value: 'purchaseorderitem', label: 'Purchase Order Items' },
  { value: 'purchasereceipt', label: 'Receipts' },
  { value: 'purchasereceiptitem', label: 'Receipt Items' },
  { value: 'recipe', label: 'Recipes' },
  { value: 'recipeitem', label: 'Recipe Items' },
  { value: 'orderconsumptionlog', label: 'Consumption Logs' },
  { value: 'stockbalance', label: 'Stock Balances' },
  { value: 'inventorytransaction', label: 'Transactions' },
  { value: 'batch', label: 'Batches' },
  { value: 'wastage', label: 'Wastage' },
  { value: 'stockcount', label: 'Stock Counts' },
  { value: 'stockcountitem', label: 'Stock Count Items' },
  { value: 'stocktransfer', label: 'Transfers' },
  { value: 'stocktransferitem', label: 'Transfer Items' },
];

// ─── Status label maps (mirror backend TextChoices) ─────────────────────────

export const PO_STATUS: Record<string, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  approved: 'Approved',
  partially_received: 'Partially Received',
  received: 'Received',
  closed: 'Closed',
  cancelled: 'Cancelled',
};

export const WASTAGE_STATUS: Record<string, string> = {
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const STOCK_COUNT_STATUS: Record<string, string> = {
  draft: 'Draft',
  counting: 'Counting',
  submitted: 'Submitted',
  review: 'Review',
  approved: 'Approved',
  rejected: 'Rejected',
  completed: 'Completed',
};

export const TRANSFER_STATUS: Record<string, string> = {
  requested: 'Requested',
  approved: 'Approved',
  dispatched: 'Dispatched',
  partially_received: 'Partially Received',
  received: 'Received',
  cancelled: 'Cancelled',
};

export const WASTAGE_REASONS: { value: string; label: string }[] = [
  { value: 'spoilage', label: 'Spoilage' },
  { value: 'expired', label: 'Expired' },
  { value: 'damaged', label: 'Damaged / Broken' },
  { value: 'overproduction', label: 'Overproduction' },
  { value: 'burned', label: 'Burned / Ruined' },
  { value: 'spilled', label: 'Spilled' },
  { value: 'other', label: 'Other' },
];

// ─── API helpers ─────────────────────────────────────────────────────────────

export async function getList<T>(path: string, params: Record<string, string | number | boolean> = {}): Promise<T[]> {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') qs.set(k, String(v)); });
  qs.set('page_size', '100');
  const url = `${path}${path.includes('?') ? '&' : '?'}${qs.toString()}`;
  const res = await fetchApi(url);
  if (!res.ok) throw new Error(await errorMessage(res));
  const data = await res.json();
  return data.results ?? data;
}

export async function postJson<T = any>(path: string, body?: unknown): Promise<T> {
  const res = await fetchApi(path, {
    method: 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await errorMessage(res));
  return res.json();
}

export async function patchJson<T = any>(path: string, body?: unknown): Promise<T> {
  const res = await fetchApi(path, {
    method: 'PATCH',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await errorMessage(res));
  return res.json();
}

async function fetchApi(path: string, options: RequestInit = {}) {
  // Import lazily to avoid a circular import at module load.
  const { apiFetch } = await import('@/lib/api');
  return apiFetch(path, options);
}

async function safeJson(res: Response): Promise<any | null> {
  try { return await res.json(); } catch { return null; }
}

const GENERIC_ERROR = 'Something went wrong. Please try again.';

/**
 * Turn a failed response into something worth showing the user.
 *
 * Every DRF error is reshaped by ``mainapp.exceptions`` as
 * ``{success, message, errors}``. `message` holds only the `detail` string, so a
 * field-level validation failure (no `detail`) read as the generic "Request
 * failed (400)" and named no cause — which is why a rejected save looked like a
 * dead button.
 */
async function errorMessage(res: Response): Promise<string> {
  const data = (await safeJson(res)) as { message?: unknown; errors?: unknown } | null;
  if (data) {
    const fieldErrors = describeFieldErrors(data.errors);
    if (fieldErrors) return fieldErrors;
    const message = getErrorMessage(data);
    if (message && message !== GENERIC_ERROR) return message;
    if (typeof data.message === 'string' && data.message.trim()) {
      return `${data.message} (${res.status})`;
    }
  }
  return `Request failed (${res.status})`;
}

/** ``{phone: ["Not valid."]}`` -> ``phone: Not valid.``, skipping the `detail`
 * key because the wrapper already mirrors it into `message`. */
function describeFieldErrors(errors: unknown): string {
  if (!errors || typeof errors !== 'object' || Array.isArray(errors)) return '';
  return Object.entries(errors as Record<string, unknown>)
    .flatMap(([field, value]) => {
      const text = Array.isArray(value)
        ? value.filter((v): v is string => typeof v === 'string').join(' ')
        : typeof value === 'string'
          ? value
          : '';
      return field === 'detail' || !text.trim() ? [] : [`${field}: ${text}`];
    })
    .join('\n');
}

export function fmtQty(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  return n.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export function fmtMoney(v: string | number | null | undefined): string {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  return `Rs ${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export function fmtDate(v: string | null | undefined): string {
  if (!v) return '—';
  return new Date(v).toLocaleString();
}

export function fmtShortDate(v: string | null | undefined): string {
  if (!v) return '—';
  return new Date(v).toLocaleDateString();
}

export function statusColor(status: string): string {
  const done = ['approved', 'received', 'completed', 'closed'];
  const warn = ['submitted', 'review', 'dispatched', 'partially_received', 'counting', 'pending'];
  const bad = ['rejected', 'cancelled', 'draft'];
  if (done.includes(status)) return 'bg-green-100 text-green-700';
  if (warn.includes(status)) return 'bg-amber-100 text-amber-700';
  if (bad.includes(status)) return 'bg-red-100 text-red-700';
  return 'bg-blue-100 text-blue-700';
}