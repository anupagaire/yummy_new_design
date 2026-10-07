'use client';

/** Shape returned by GET /api/v1/admin/orders/{id}/bill/ */
export interface BillPayload {
  restaurant_name?: string;
  restaurant_address?: string;
  logo_url?: string;
  pan_vat_number?: string;
  bill_number?: string;
  order_id: number;
  table_number?: string | null;
  room_number?: string | null;
  customer_name?: string;
  customer_phone?: string;
  customer_email?: string;
  /** Staff account that took a walk-in order ("Ordered by"). */
  ordered_by?: string;
  /** Staff account that settled the bill ("Billed by"). */
  billed_by?: string;
  /** When it was settled (YYYY-MM-DD HH:MM). */
  billed_at?: string;
  items: {
    name: string;
    quantity: number;
    unit_price: string;
    subtotal: string;
    notes?: string;
  }[];
  subtotal: string;
  vat_rate: string;
  vat_amount: string;
  round_off: string;
  total: string;
  created_on: string;
  printer_width?: '58mm' | '80mm';
  status?: string;
  notes?: string;
  /** Billing breakdown, populated once the counter settles the order. */
  discount_percent?: string;
  discount_amount?: string;
  /** True when the discount was entered as a flat Rs. amount. */
  discount_is_flat?: boolean;
  discount_flat_amount?: string;
  discount_reason?: string;
  /** Renders the "estimated bill" banner instead of a settled receipt. */
  estimate?: boolean;
  payment_method_label?: string;
  payment_reference?: string;
  paid_amount?: string;
  change_amount?: string;
  /** Split settlement: the second method and its amount. */
  split_payment_method?: string;
  split_payment_method_label?: string;
  split_payment_amount?: string;
  split_payment_reference?: string;
  /** Both halves of a split (or the single method) in one list. */
  payment_parts?: {
    method: string;
    label: string;
    amount: string;
    reference?: string;
  }[];
}

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildReceiptHtml(bill: BillPayload, estimate = false): string {
  const width = bill.printer_width === '58mm' ? '58mm' : '80mm';
  const isEstimate = estimate || bill.estimate === true;
  const rows = (bill.items ?? [])
    .map(
      (item) => `
      <tr>
        <td class="qty">${esc(item.quantity)}x</td>
        <td class="name">${esc(item.name)}${item.notes ? `<div class="note">${esc(item.notes)}</div>` : ''}</td>
        <td class="amount">${esc(item.subtotal)}</td>
      </tr>`,
    )
    .join('');

  const location = bill.table_number
    ? `Table ${esc(bill.table_number)}`
    : bill.room_number
      ? `Room ${esc(bill.room_number)}`
      : 'Online';

  // Rounding is only ever a fraction of a rupee, so it is added onto the VAT
  // amount and printed as one "VAT … and Rounding: total" line, matching the
  // printer ticket: the guest reads the VAT and its rounding together.
  const roundOff = parseFloat(bill.round_off || '0');
  const vatLabel =
    roundOff !== 0
      ? `VAT ${esc(bill.vat_rate)} and Rounding:`
      : `VAT ${esc(bill.vat_rate)}`;
  const vatValue =
    roundOff !== 0
      ? (parseFloat(bill.vat_amount || '0') + roundOff).toFixed(2)
      : bill.vat_amount;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${esc(bill.bill_number || `Bill #${bill.order_id}`)}</title>
<style>
  /* A receipt roll has no real page margin: the 4 mm inset used to push the
     first line about a centimetre down the slip (the printer adds its own top
     margin on top of it). A 1 mm top inset keeps the header off the tear bar
     without the gap, and the bottom padding gives the cutter room so it never
     slices through the last line. */
  @page { size: ${width} auto; margin: 1mm 2mm 0 2mm; }
  * { box-sizing: border-box; }
  body { width: ${width}; margin: 0; padding: 0 0 10mm; font-family: "Courier New", "Nirmala UI", "Noto Sans Devanagari", monospace; font-size: 12px; color: #000; }
  .center { text-align: center; }
  .logo { max-width: 60%; max-height: 60px; margin: 0 auto 6px; display: block; }
  h1 { font-size: 15px; margin: 0 0 2px; }
  .muted { font-size: 10px; }
  hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; }
  td { vertical-align: top; padding: 1px 0; }
  .qty { width: 24px; }
  .amount { text-align: right; white-space: nowrap; }
  .note { font-size: 10px; font-style: italic; }
  .totals td { padding: 1px 0; }
  .totals .label { text-align: right; padding-right: 8px; }
  .totals .value { text-align: right; white-space: nowrap; }
  .grand { font-size: 14px; font-weight: bold; border-top: 1px solid #000; }
  .footer { margin-top: 8px; font-size: 10px; text-align: center; }
</style>
</head>
<body>
  ${bill.logo_url ? `<img class="logo" src="${esc(bill.logo_url)}" alt="" />` : ''}
  <div class="center">
    <h1>${esc(bill.restaurant_name || 'Receipt')}</h1>
    ${bill.restaurant_address ? `<div class="muted">${esc(bill.restaurant_address)}</div>` : ''}
    ${bill.pan_vat_number ? `<div class="muted">PAN/VAT: ${esc(bill.pan_vat_number)}</div>` : ''}
  </div>
  ${isEstimate ? '<div class="center"><strong>*** ESTIMATED BILL ***</strong></div>' : ''}
  <hr />
  <table>
    <tr><td>Bill No.</td><td class="amount">${esc(bill.bill_number || '-')}</td></tr>
    <tr><td>Order</td><td class="amount">#${esc(bill.order_id)} · ${location}</td></tr>
    <tr><td>Date</td><td class="amount">${esc(bill.created_on)}</td></tr>
    ${bill.customer_name ? `<tr><td>Guest</td><td class="amount">${esc(bill.customer_name)}</td></tr>` : ''}
    ${bill.customer_phone ? `<tr><td>Phone</td><td class="amount">${esc(bill.customer_phone)}</td></tr>` : ''}
    ${bill.ordered_by ? `<tr><td>Ordered by</td><td class="amount">${esc(bill.ordered_by)}</td></tr>` : ''}
    ${!isEstimate && bill.billed_by ? `<tr><td>Billed by</td><td class="amount">${esc(bill.billed_by)}${bill.billed_at ? ` · ${esc(bill.billed_at)}` : ''}</td></tr>` : ''}
  </table>
  <hr />
  <table>${rows}</table>
  <hr />
  <table class="totals">
    <tr><td class="label">Subtotal</td><td class="value">${esc(bill.subtotal)}</td></tr>
    <tr><td class="label">${vatLabel}</td><td class="value">${esc(vatValue)}</td></tr>
    ${parseFloat(bill.discount_amount || '0') > 0
      ? `<tr><td class="label">Discount (${bill.discount_is_flat ? `Rs. ${esc(bill.discount_flat_amount)}` : `${esc(bill.discount_percent)}%`})${bill.discount_reason ? ` — ${esc(bill.discount_reason)}` : ''}</td><td class="value">− ${esc(bill.discount_amount)}</td></tr>`
      : ''}
    <tr class="grand"><td class="label">TOTAL</td><td class="value">Rs. ${esc(bill.total)}</td></tr>
    ${bill.payment_parts && bill.payment_parts.length > 1
      ? bill.payment_parts
          .map(
            (part) =>
              `<tr><td class="label">Paid by ${esc(part.label)}</td><td class="value">Rs. ${esc(part.amount)}${part.reference ? ` · ${esc(part.reference)}` : ''}</td></tr>`,
          )
          .join('')
      : bill.payment_method_label
        ? `<tr><td class="label">Paid by</td><td class="value">${esc(bill.payment_method_label)}${bill.payment_reference ? ` · ${esc(bill.payment_reference)}` : ''}</td></tr>`
        : ''}
    ${parseFloat(bill.change_amount || '0') > 0
      ? `<tr><td class="label">Change</td><td class="value">Rs. ${esc(bill.change_amount)}</td></tr>`
      : ''}
  </table>
  ${bill.notes ? `<hr /><div class="muted">Note: ${esc(bill.notes)}</div>` : ''}
  <div class="footer">Thank you! Please visit again.</div>
</body>
</html>`;
}

/**
 * Print a bill through a hidden iframe so the app's own CSS is untouched and
 * no popup window is required (popup blockers would otherwise break this).
 */
export function printBill(bill: BillPayload, options: { estimate?: boolean } = {}): void {
  if (typeof document === 'undefined') return;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  let printed = false;
  const cleanup = () => window.setTimeout(() => iframe.remove(), 1500);
  const doPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };

  doc.open();
  doc.write(buildReceiptHtml(bill, options.estimate === true));
  doc.close();

  // Print once the (tiny) document is laid out; the timeout is a fallback for
  // engines that already fired onload during doc.write().
  iframe.onload = doPrint;
  window.setTimeout(doPrint, 400);
}
