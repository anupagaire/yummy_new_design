'use client';

import { useState, useRef } from 'react';
import { Printer, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { printBillSmart } from '@/lib/printing';

interface BillData {
  restaurant_name: string;
  restaurant_address: string;
  logo_url?: string;
  pan_vat_number: string;
  bill_number: string;
  order_id: number;
  table_number: string | null;
  room_number: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  items: { name: string; quantity: number; unit_price: string; subtotal: string; notes: string }[];
  subtotal: string;
  vat_rate: string;
  vat_amount: string;
  round_off: string;
  total: string;
  created_on: string;
  printer_width: string;
  status: string;
  notes: string;
  /** Billing breakdown — populated once the counter settles the order. */
  discount_percent?: string;
  discount_amount?: string;
  discount_reason?: string;
  payment_method_label?: string;
  payment_reference?: string;
  paid_amount?: string;
  change_amount?: string;
}

/** Minimal HTML escaping for the few free-text fields printed on the receipt. */
function escBill(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface PrintBillProps {
  isOpen: boolean;
  orderId: number;
  onClose: () => void;
}

function generateReceiptHTML(bill: BillData): string {
  const is58mm = bill.printer_width === '58mm';
  const width = is58mm ? '58mm' : '80mm';

  // Adaptive font sizes for thermal printers
  const namePx = is58mm ? 14 : 18;
  const addrPx = is58mm ? 8 : 10;
  const labelPx = is58mm ? 7 : 9;
  const bodyPx = is58mm ? 9 : 11;
  const totalPx = is58mm ? 13 : 16;
  const thanksPx = is58mm ? 10 : 12;
  const pad = is58mm ? '3mm' : '5mm';

  const total = parseFloat(bill.total).toFixed(2);
  const subtotal = parseFloat(bill.subtotal).toFixed(2);
  const vatAmt = parseFloat(bill.vat_amount).toFixed(2);
  // Uplift from rounding each line's VAT-inclusive price up to the nearest Rs. 5.
  const roundOff = parseFloat(bill.round_off || '0') || 0;
  const roundOffRow = roundOff > 0
    ? `<div class="trow">
      <span class="tlbl">Round off</span>
      <span>Rs. ${roundOff.toFixed(2)}</span>
    </div>`
    : '';

  // Discount is taken off the taxable base before VAT, so it is shown between
  // the subtotal and the VAT line — that is the order the money is computed in.
  const discountAmt = parseFloat(bill.discount_amount || '0') || 0;
  const discountLabel = bill.discount_reason
    ? `Discount (${parseFloat(bill.discount_percent || '0')}%) ${escBill(bill.discount_reason)}`
    : `Discount (${parseFloat(bill.discount_percent || '0')}%)`;
  const discountRow = discountAmt > 0
    ? `<div class="trow">
      <span class="tlbl">${discountLabel}</span>
      <span>− Rs. ${discountAmt.toFixed(2)}</span>
    </div>`
    : '';

  // Settlement details, for a receipt the guest can keep.
  const tendered = parseFloat(bill.paid_amount || '0') || 0;
  const change = parseFloat(bill.change_amount || '0') || 0;
  const paymentRows = bill.payment_method_label
    ? `<div class="trow">
        <span class="tlbl">Paid by</span>
        <span>${escBill(bill.payment_method_label)}${bill.payment_reference ? ` · ${escBill(bill.payment_reference)}` : ''}</span>
      </div>`
      + (tendered > 0
        ? `<div class="trow"><span class="tlbl">Tendered</span><span>Rs. ${tendered.toFixed(2)}</span></div>`
        : '')
      + (change > 0
        ? `<div class="trow"><span class="tlbl">Change</span><span>Rs. ${change.toFixed(2)}</span></div>`
        : '')
    : '';

  // Build item rows
  const itemRows = bill.items.map(item => {
    const notesHtml = item.notes ? `<span class="item-note">${item.notes}</span>` : '';
    return `
  <div class="item-row">
    <span class="item-name">${item.name}${notesHtml}</span>
    <span class="item-qty">${item.quantity}</span>
    <span class="item-rate">${parseFloat(item.unit_price).toFixed(2)}</span>
    <span class="item-amt">${parseFloat(item.subtotal).toFixed(2)}</span>
  </div>`;
  }).join('');

  // Build customer section
  let customerHtml = '';
  if (bill.customer_name || bill.customer_phone || bill.customer_email) {
    const rows: string[] = [];
    if (bill.customer_name) rows.push(`<div class="cust-row"><span class="clbl">Name</span> <span class="cval">${bill.customer_name}</span></div>`);
    if (bill.customer_phone) rows.push(`<div class="cust-row"><span class="clbl">Phone</span> <span class="cval">${bill.customer_phone}</span></div>`);
    if (bill.customer_email) rows.push(`<div class="cust-row"><span class="clbl">Email</span> <span class="cval">${bill.customer_email}</span></div>`);
    customerHtml = `
  <div class="cust">
    <div class="sec-lbl">Customer</div>
    ${rows.join('\n    ')}
  </div>
  <hr class="divider-thin"/>`;
  }

  // PAN/VAT in header
  const panVatHtml = bill.pan_vat_number
    ? `<div class="tax-row"><span class="tax-lbl">PAN / VAT Registration</span><br/><span class="tax-val">${bill.pan_vat_number}</span></div>`
    : '';

  // PAN/VAT in footer
  const panVatFooter = bill.pan_vat_number
    ? `<div class="sub" style="margin-top:1mm;">PAN/VAT: ${bill.pan_vat_number}</div>`
    : '';

  // Table / Room in meta
  const tableMeta = bill.table_number
    ? `<span class="lbl">Table</span><span class="val">${bill.table_number}</span>`
    : '';
  const roomMeta = bill.room_number
    ? `<span class="lbl">Room</span><span class="val">${bill.room_number}</span>`
    : '';

  return `
<!DOCTYPE html>
<html>
<head>
  <title>Tax Invoice ${bill.bill_number}</title>
  <style>
    @media print {
      @page { size: ${width} auto; margin: 2mm; }
      body { margin: 0; padding: 0; }
      .no-print { display: none !important; }
      .item-row, .total-grand, .footer-group { page-break-inside: avoid; }
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif;
      font-size: ${bodyPx}px;
      width: ${width};
      padding: ${pad};
      color: #1a1a1a;
      background: #fff;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
    }

    /* ── Header ── */
    .hdr { text-align: center; padding-bottom: 3mm; margin-bottom: 2mm; }
    .hdr .logo {
      display: block; margin: 0 auto 1.5mm;
      max-height: ${is58mm ? '12mm' : '16mm'}; max-width: 75%;
      object-fit: contain;
    }
    .hdr h1 {
      font-size: ${namePx}px; font-weight: 800;
      letter-spacing: 1px; text-transform: uppercase;
      margin-bottom: 1mm; color: #000;
      word-break: break-word;
    }
    .hdr .addr {
      font-size: ${addrPx}px; color: #666;
      margin-bottom: 1.5mm; line-height: 1.4;
      word-break: break-word;
    }
    .hdr .tax-row { line-height: 1.5; }
    .hdr .tax-lbl {
      font-size: ${labelPx}px; color: #999;
      text-transform: uppercase; letter-spacing: 0.8px;
    }
    .hdr .tax-val {
      font-size: ${bodyPx}px; font-weight: 700; color: #1a1a1a;
    }

    /* ── Dividers ── */
    .divider-thin { border: none; border-top: 1px solid #e5e5e5; margin: 0; }
    .divider-med  { border: none; border-top: 1.5px solid #ccc; margin: 0; }
    .divider-bold { border: none; border-top: 2.5px solid #1a1a1a; margin: 0; }

    /* ── Meta ── */
    .meta {
      display: flex; justify-content: space-between;
      padding: 2mm 0; font-size: ${bodyPx}px;
    }
    .meta-left, .meta-right { flex: 1; }
    .meta-right { text-align: right; }
    .meta .lbl {
      display: block; font-size: ${labelPx}px; color: #999;
      text-transform: uppercase; letter-spacing: 0.5px;
      margin-bottom: 0.3mm;
    }
    .meta .val {
      display: block; font-weight: 600; color: #1a1a1a;
      margin-bottom: 1.5mm;
      word-break: break-all;
    }

    /* ── Customer ── */
    .cust { padding: 2mm 0; }
    .cust .sec-lbl {
      font-size: ${labelPx}px; color: #999;
      text-transform: uppercase; letter-spacing: 0.8px;
      margin-bottom: 1mm;
    }
    .cust-row { line-height: 1.7; font-size: ${bodyPx}px; }
    .cust-row .clbl {
      display: inline-block; min-width: ${is58mm ? '12mm' : '16mm'};
      color: #999; font-size: ${labelPx}px;
      text-transform: uppercase; letter-spacing: 0.3px;
    }
    .cust-row .cval { color: #1a1a1a; font-weight: 500; word-break: break-all; }

    /* ── Items ── */
    .items-hdr {
      display: flex; font-size: ${labelPx}px; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.5px; color: #888;
      padding: 1.5mm 0 1mm 0;
    }
    .items-hdr .ic { flex: 1; }
    .items-hdr .iq { width: 16%; text-align: center; }
    .items-hdr .ir { width: 20%; text-align: right; }
    .items-hdr .ia { width: 24%; text-align: right; }

    .item-row {
      display: flex; font-size: ${bodyPx}px;
      padding: 1.2mm 0; line-height: 1.5;
    }
    .item-row + .item-row { border-top: 1px dashed #f0f0f0; }
    .item-name {
      flex: 1; overflow: hidden; text-overflow: ellipsis;
      word-break: break-word;
    }
    .item-note {
      font-size: ${labelPx}px; color: #999; font-style: italic;
      display: block; margin-top: 0.3mm;
    }
    .item-qty { width: 16%; text-align: center; }
    .item-rate { width: 20%; text-align: right; color: #555; }
    .item-amt { width: 24%; text-align: right; font-weight: 600; }

    /* ── Totals ── */
    .totals { margin-top: 2mm; }
    .trow {
      display: flex; justify-content: space-between;
      font-size: ${bodyPx}px; padding: 0.8mm 0; color: #555;
    }
    .trow .tlbl {
      text-transform: uppercase; letter-spacing: 0.3px;
      font-size: ${labelPx + 1}px;
    }

    .total-grand {
      display: flex; justify-content: space-between;
      font-size: ${totalPx}px; font-weight: 800; color: #000;
      padding: 2mm 0 1.5mm 0; letter-spacing: 0.3px;
    }
    .total-grand .tlbl { text-transform: uppercase; }

    /* ── Footer ── */
    .footer-group {
      text-align: center; padding-top: 2.5mm; margin-top: 1mm;
    }
    .footer-group .thanks {
      font-size: ${thanksPx}px; font-weight: 700;
      color: #1a1a1a; text-transform: uppercase;
      letter-spacing: 0.5px; margin-bottom: 0.8mm;
    }
    .footer-group .sub {
      font-size: ${labelPx}px; color: #999; line-height: 1.7;
    }
    .footer-group .brand {
      font-size: ${labelPx}px; color: #bbb;
      margin-top: 1.5mm; letter-spacing: 0.3px;
    }
  </style>
</head>
<body>

  <!-- ═══════ HEADER ═══════ -->
  <div class="hdr">
    ${bill.logo_url ? `<img src="${bill.logo_url}" alt="" class="logo" />` : ''}
    <h1>${bill.restaurant_name}</h1>
    <div class="addr">${bill.restaurant_address}</div>
    ${panVatHtml}
  </div>
  <hr class="divider-bold" style="margin-bottom: 1mm;"/>

  <!-- ═══════ INVOICE META ═══════ -->
  <div class="meta">
    <div class="meta-left">
      <span class="lbl">Invoice No.</span>
      <span class="val">${bill.bill_number}</span>
      <span class="lbl">Date &amp; Time</span>
      <span class="val">${bill.created_on}</span>
    </div>
    <div class="meta-right">
      <span class="lbl">Order</span>
      <span class="val">#${bill.order_id}</span>
      ${tableMeta}
      ${roomMeta}
    </div>
  </div>
  <hr class="divider-thin"/>

  <!-- ═══════ CUSTOMER ═══════ -->
  ${customerHtml}

  <!-- ═══════ ITEMS ═══════ -->
  <div class="items-hdr">
    <span class="ic">Item</span>
    <span class="iq">Qty</span>
    <span class="ir">Rate</span>
    <span class="ia">Amount</span>
  </div>

  ${itemRows}

  <hr class="divider-thin" style="margin-top: 1.5mm;"/>

  <!-- ═══════ TOTALS ═══════ -->
  <div class="totals">
    <div class="trow">
      <span class="tlbl">Subtotal</span>
      <span>Rs. ${subtotal}</span>
    </div>
    ${discountRow}
    <div class="trow">
      <span class="tlbl">VAT (${bill.vat_rate})</span>
      <span>Rs. ${vatAmt}</span>
    </div>
    ${roundOffRow}
    ${paymentRows}
  </div>
  <hr class="divider-bold"/>
  <div class="total-grand footer-group">
    <span class="tlbl">Total Due</span>
    <span>Rs. ${total}</span>
  </div>

  <!-- ═══════ FOOTER ═══════ -->
  <hr class="divider-med"/>
  <div class="footer-group" style="padding-top: 2.5mm;">
    <div class="thanks">Thank You</div>
    <div class="sub">We appreciate your business</div>
    ${panVatFooter}
    <div class="brand">Powered by YummyNepal POS</div>
  </div>

</body>
</html>`;
}

export default function PrintBill({ isOpen, orderId, onClose }: PrintBillProps) {
  const [width, setWidth] = useState<'58mm' | '80mm'>('80mm');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const fetchAndPrint = async (printWidth: '58mm' | '80mm'): Promise<BillData | null> => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch(`/api/v1/admin/orders/${orderId}/bill/?width=${printWidth}`);
      if (!res.ok) throw new Error(`Failed to fetch bill (${res.status})`);
      const bill: BillData = await res.json();

      // Printing the bill settles the order, but fetching it must not: the GET is
      // read-only now (a preview or an accidental prefetch used to settle the
      // order). The explicit POST records the settle and *who* billed it. A
      // failure here must not block the receipt — the counter can re-settle from
      // the order row ("Mark settled") — so it is reported, not thrown.
      try {
        const settleRes = await apiFetch(`/api/v1/admin/orders/${orderId}/bill/`, {
          method: 'POST',
        });
        if (!settleRes.ok) {
          setError('Receipt printed, but the order could not be marked as billed. Use "Mark settled".');
        }
      } catch {
        setError('Receipt printed, but the order could not be marked as billed. Use "Mark settled".');
      }

      // Render in hidden iframe for clean printing
      if (iframeRef.current) {
        const html = generateReceiptHTML(bill);
        const doc = iframeRef.current.contentDocument;
        if (doc) {
          doc.open();
          doc.write(html);
          doc.close();
        }
      }
      return bill;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load bill');
      return null;
    } finally {
      setLoading(false);
    }
  };

  /**
   * Print through the configured counter printer when the outlet has automatic
   * printing on; otherwise use the browser print dialog exactly as before.
   */
  const handlePrint = async () => {
    setNotice('');
    const bill = await fetchAndPrint(width);
    if (!bill) return;

    const how = await printBillSmart(orderId, bill);
    if (how === 'printer') {
      setNotice('Bill sent to the counter printer.');
      return;
    }
    setTimeout(() => {
      iframeRef.current?.contentWindow?.print();
    }, 500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="bg-white rounded-2xl w-full max-w-sm" style={{ boxShadow: '0 25px 50px rgba(0,0,0,0.25)' }}>
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: '#b45309', color: '#fff' }}>
              <Printer size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Print Bill</h2>
              <p className="text-xs text-gray-400">Order #{orderId}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 transition-colors">
            <X size={20} className="text-gray-400" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Printer width */}
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-2">Printer Width</label>
            <div className="flex gap-2">
              {(['58mm', '80mm'] as const).map(w => (
                <button
                  key={w}
                  onClick={() => setWidth(w)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-bold transition-all"
                  style={{
                    background: width === w ? '#fdf6ec' : '#f9fafb',
                    color: width === w ? '#513012' : '#6b7280',
                    border: `1.5px solid ${width === w ? 'rgba(81,48,18,0.3)' : '#e5e7eb'}`,
                  }}
                >
                  {w === '58mm' ? '📱 58mm (Small)' : '🧾 80mm (Standard)'}
                </button>
              ))}
            </div>
          </div>

          {/* Preview placeholder */}
          <div
            className="rounded-xl p-6 text-center"
            style={{ background: '#f9fafb', border: '1px dashed #d1d5db' }}
          >
            <Printer size={32} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm text-gray-400">Bill preview will appear in print dialog</p>
          </div>

          {error && (
            <p className="text-sm text-red-500 bg-red-50 p-3 rounded-xl">{error}</p>
          )}

          {notice && (
            <p className="text-sm text-green-700 bg-green-50 p-3 rounded-xl">{notice}</p>
          )}

          <button
            onClick={handlePrint}
            disabled={loading}
            className="w-full py-3 rounded-xl text-sm font-bold text-white transition-all flex items-center justify-center gap-2"
            style={{
              background: loading ? '#ccc' : '#b45309',
              cursor: loading ? 'not-allowed' : 'pointer',
            }}
          >
            <Printer size={16} />
            {loading ? 'Loading...' : 'Print Bill'}
          </button>

          <p className="text-xs text-center text-gray-400">
            Uses thermal receipt printer format ({width})
          </p>
          <p className="text-[11px] text-center text-gray-400">
            With automatic printing configured, this goes straight to your counter printer.
          </p>
        </div>

        {/* Hidden iframe for printing */}
        <iframe ref={iframeRef} className="hidden" title="Print preview" />
      </div>
    </div>
  );
}
