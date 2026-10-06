import { apiFetch } from '@/lib/api';
import { printBill, type BillPayload } from '@/lib/printBill';

/**
 * Printer integration.
 *
 * Printing is configured **per restaurant**, never per account: whichever staff
 * member is signed in at the counter PC (billing, admin, branch manager, owner)
 * reads the same policy. Tickets are rendered server-side and picked up by the
 * local Print Bridge agent; when no agent is installed the counter page prints
 * them itself from the outbox, so the feature degrades instead of failing.
 */

export type PrinterStation = 'kitchen' | 'counter' | 'bar' | 'expo';

export type PrinterDriver =
  | 'network_raw'
  | 'windows_spool'
  | 'cups_queue'
  | 'raw_usb'
  | 'serial'
  | 'bluetooth_spp'
  | 'browser_print'
  | 'direct_network';

export type PrinterStatus = 'online' | 'offline' | 'error' | 'unconfigured' | 'browser' | 'unknown';

/**
 * Where an item prints. An empty string means "use the category default", and
 * `'none'` means it never auto-prints.
 */
export type RoutingStation = '' | PrinterStation | 'none';

export interface RoutingItem {
  id: number;
  name: string;
  print_station: RoutingStation;
  /** What it resolves to right now (item override → category → kitchen). */
  effective_station: string;
}

export interface RoutingCategory {
  id: number;
  name: string;
  print_station: RoutingStation;
  items: RoutingItem[];
}

export interface ItemRouting {
  fallback_unrouted_to_kitchen: boolean;
  /** The selectable destinations, labels included, straight from the server. */
  stations: { value: RoutingStation; label: string }[];
  categories: RoutingCategory[];
}

export interface ItemRoutingPatch {
  fallback_unrouted_to_kitchen?: boolean;
  categories?: { id: number; print_station: RoutingStation }[];
  items?: { id: number; print_station: RoutingStation }[];
}

export interface Printer {
  id: number;
  name: string;
  station: PrinterStation;
  station_label: string;
  driver: PrinterDriver;
  driver_label: string;
  agent: number | null;
  agent_name: string;
  target: Record<string, string | number> | null;
  driver_options: Record<string, unknown> | null;
  paper_width: '58mm' | '80mm';
  copies: number;
  is_default_for_station: boolean;
  price_visible: boolean;
  show_logo: boolean;
  label_override: string;
  label: string;
  enabled: boolean;
  sort_order: number;
  status: PrinterStatus;
  needs_agent: boolean;
  last_seen_ok: boolean | null;
  last_error: string;
  last_tested_at: string | null;
}

export type PrinterInput = Partial<
  Pick<
    Printer,
    | 'name' | 'station' | 'driver' | 'agent' | 'target' | 'driver_options'
    | 'paper_width' | 'copies' | 'is_default_for_station' | 'price_visible'
    | 'show_logo' | 'label_override' | 'enabled' | 'sort_order'
  >
>;

export interface DiscoveredPrinter {
  name?: string;
  driver?: string;
  target?: Record<string, unknown>;
  [key: string]: unknown;
}

/**
 * What the agent last reported about its own machine.
 *
 * This is the part the server cannot know by itself — how much is queued on that
 * disk, which folder the log is really in, whether the token on that PC still
 * sees printing as enabled. Every field is optional: an older agent reports less.
 */
export interface AgentStatusReport {
  version?: string;
  pid?: number;
  uptime_seconds?: number;
  spool_pending?: number;
  spool_dir?: string;
  log_file?: string;
  config_file?: string;
  log_level?: string;
  printing_enabled?: boolean | null;
  printers_configured?: number;
  /**
   * A self-update in flight. Present only while a candidate is unconfirmed, so
   * the card can say "updating to 1.7.1 — rollback if it does not start".
   */
  update?: { from?: string; to?: string; attempts?: number; state?: string } | null;
}

/**
 * Whether an agent is behind the published Print Bridge release.
 *
 * Computed server-side from the release manifest, so it always agrees with the
 * offer the machine itself is handed on its heartbeat.
 */
export interface AgentUpdateState {
  /** The published version, or '' when nothing has been published yet. */
  latest_version: string;
  available: boolean;
  /**
   * Older than the release's `min_from`, so it cannot install the update by
   * itself and needs the installer run once — the honest answer for anything
   * older than the first release that shipped an updater.
   */
  requires_reinstall: boolean;
  /** True when updating is switched off server-side. */
  paused: boolean;
  mandatory: boolean;
}

export interface PrintAgent {
  id: number;
  name: string;
  token_prefix: string;
  hostname: string;
  platform: string;
  agent_version: string;
  discovered_printers: DiscoveredPrinter[];
  last_seen_at: string | null;
  is_online: boolean;
  seconds_since_seen: number | null;
  is_active: boolean;
  revoked_at: string | null;
  printer_count: number;
  branch_name: string;
  /** 'status' | 'restart' | 'update' while one waits for the next heartbeat. */
  pending_command: string;
  command_requested_at: string | null;
  reported_status: AgentStatusReport;
  reported_status_at: string | null;
  /** False when the report above is older than the freshness window. */
  status_is_fresh: boolean;
  /** Absent only against a server that predates the update offer. */
  update?: AgentUpdateState;
  /** Only present on create / rotate — it is never readable again. */
  token?: string;
  install_hint?: string;
  /** Human sentence explaining what a queued command will do. */
  detail?: string;
}

/** Outlet policy: what prints when. */
export interface PrintPolicy {
  printing_enabled: boolean;
  print_kot_on_new_order: boolean;
  hold_online_kot_until_approval: boolean;
  print_kot_on_online_approval: boolean;
  print_kot_on_new_batch: boolean;
  print_void_on_cancel: boolean;
  auto_bill_copy_on_settle: boolean;
  kot_copies: number;
  drop_kot_older_than_minutes: number;
  agent_offline_alert_minutes: number;
}

export interface TicketBlock {
  text: string;
  align: 'left' | 'center' | 'right';
  size: 'normal' | 'large' | 'huge';
  bold: boolean;
}

export interface TicketPayload {
  version: number;
  kind: 'kot' | 'addon_kot' | 'void' | 'bill' | 'report' | 'test';
  header: string;
  order_id: number | null;
  location: string;
  width: '58mm' | '80mm';
  copies: number;
  blocks: TicketBlock[];
  text: string;
  html: string;
}

export interface PrintJob {
  id: number;
  order: number | null;
  order_id: number | null;
  printer: number;
  printer_name: string;
  printer_station: PrinterStation;
  driver: PrinterDriver;
  kind: string;
  kind_label: string;
  status: 'queued' | 'claimed' | 'done' | 'failed' | 'cancelled';
  status_label: string;
  attempts: number;
  last_error: string;
  created_on: string;
  printed_at: string | null;
  age_seconds: number | null;
  payload: TicketPayload;
}

export interface PrintStatus {
  printing_enabled: boolean;
  printers: {
    id: number;
    name: string;
    station: PrinterStation;
    driver: PrinterDriver;
    status: PrinterStatus;
    enabled: boolean;
    price_visible: boolean;
    last_error: string;
    last_seen_ok: boolean | null;
    /** The counter PC (Print Bridge agent) that drives this printer, if any. */
    agent: number | null;
    /** The fallback pick when this terminal has not identified its own printer. */
    is_default_for_station: boolean;
  }[];
  kitchen: { configured: boolean; online: boolean; count: number };
  unprinted: { count: number; oldest_created_on: string | null; oldest_age_minutes: number | null };
}

/**
 * How a queue-backed printer is sent its ticket.
 *
 * `auto` is raw ESC/POS first with plain text as a fallback, which is what a
 * thermal printer wants. A host-based (GDI) printer — a Canon LBP, most cheap
 * inkjets — accepts the raw job and renders nothing, so the ticket looks printed
 * and no paper comes out; those need `text`, which goes through their own
 * driver. `raw` reports a failure instead of falling back.
 */
export type PrintMode = 'auto' | 'raw' | 'text';

export const PRINT_MODE_META: { value: PrintMode; label: string; help: string }[] = [
  {
    value: 'auto',
    label: 'Automatic (recommended)',
    help: 'Send ESC/POS first, then plain text through the driver if that fails. Right for a thermal receipt printer.',
  },
  {
    value: 'text',
    label: 'Through the Windows / Linux driver (plain text)',
    help: 'Choose this for a laser or ordinary office printer (a Canon LBP, an inkjet). Those accept ESC/POS and print nothing, which looks like it worked.',
  },
  {
    value: 'raw',
    label: 'ESC/POS only (thermal printers)',
    help: 'Never falls back to the driver, so a printer that cannot read ESC/POS shows an error instead of silently swallowing the ticket.',
  },
];

export const DRIVER_META: Record<
  PrinterDriver,
  {
    label: string;
    help: string;
    needsAgent: boolean;
    targetLabel?: string;
    targetKey?: string;
    /** True when a RAW job can be accepted and quietly discarded. */
    printMode?: boolean;
  }
> = {
  network_raw: {
    label: 'Network printer (raw ESC/POS)',
    help: 'Print straight to the printer over the network. Fastest and most reliable for a kitchen.',
    needsAgent: true,
    targetLabel: 'Printer IP address',
    targetKey: 'host',
  },
  windows_spool: {
    label: 'Windows installed printer',
    help: 'Use a printer installed in Windows with its own driver (typical for a USB counter printer).',
    needsAgent: true,
    targetLabel: 'Windows printer name',
    targetKey: 'printer_name',
    printMode: true,
  },
  cups_queue: {
    label: 'Linux / macOS CUPS queue',
    help: 'Send the ticket to a CUPS queue on this machine.',
    needsAgent: true,
    targetLabel: 'CUPS queue name',
    targetKey: 'queue',
    printMode: true,
  },
  raw_usb: {
    label: 'USB ESC/POS printer (no driver)',
    help: 'Talk to the printer directly over USB. Use when no vendor driver is installed.',
    needsAgent: true,
    targetLabel: 'USB device id (vendor:product)',
    targetKey: 'device_id',
  },
  serial: {
    label: 'Serial / COM port',
    help: 'Older serial printers, or a cash drawer on a serial port.',
    needsAgent: true,
    targetLabel: 'Port (e.g. COM3 or /dev/ttyUSB0)',
    targetKey: 'port',
  },
  bluetooth_spp: {
    label: 'Bluetooth printer',
    help: 'A paired Bluetooth thermal printer — handy for a tablet counter.',
    needsAgent: true,
    targetLabel: 'Bluetooth address',
    targetKey: 'address',
  },
  browser_print: {
    label: 'Browser print (no install)',
    help: 'The counter page prints it to the printer Windows has set as default. One printer only, but zero setup.',
    needsAgent: false,
  },
  direct_network: {
    label: 'Direct from server (on-prem only)',
    help: 'Only works when this server can reach the printer on the restaurant network.',
    needsAgent: false,
    targetLabel: 'Printer IP address',
    targetKey: 'host',
  },
};

async function errorMessage(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => null);
  if (!data) return fallback;
  if (typeof data.detail === 'string') return data.detail;
  // The API wraps DRF field errors as { success: false, errors: { field: [..] } }.
  // Without this the operator would see the generic "Request failed." wrapper
  // instead of the real reason ("that name already prints to the same target").
  if (data.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors as Record<string, unknown>)
      .flat()
      .find((value) => typeof value === 'string' && value);
    if (first) return String(first);
  }
  if (typeof data === 'object') {
    const first = Object.entries(data as Record<string, unknown>).find(([, value]) => value);
    if (first) {
      const [field, value] = first;
      const text = Array.isArray(value) ? value[0] : value;
      return typeof text === 'string' ? `${field}: ${text}` : fallback;
    }
  }
  return fallback;
}

// ── policy ────────────────────────────────────────────────────────────────

export async function fetchPrintSettings(restaurantId?: number): Promise<PrintPolicy> {
  const qs = restaurantId ? `?restaurant=${restaurantId}` : '';
  const res = await apiFetch(`/api/v1/printing/settings/${qs}`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load printing settings.'));
  return res.json();
}

export async function updatePrintSettings(
  patch: Partial<PrintPolicy>,
  restaurantId?: number,
): Promise<PrintPolicy> {
  const body = restaurantId ? { ...patch, restaurant: restaurantId } : patch;
  const res = await apiFetch('/api/v1/printing/settings/', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to save printing settings.'));
  return res.json();
}

export async function fetchItemRouting(restaurantId?: number): Promise<ItemRouting> {
  const qs = restaurantId ? `?restaurant=${restaurantId}` : '';
  const res = await apiFetch(`/api/v1/printing/routing/${qs}`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load item routing.'));
  return res.json();
}

/**
 * Save one or more destination changes.
 *
 * Only the rows passed are touched, so changing a single dropdown does not
 * rewrite the whole menu — the response says how many rows were updated.
 */
export async function saveItemRouting(
  patch: ItemRoutingPatch,
  restaurantId?: number,
): Promise<{ updated: number }> {
  const body = restaurantId ? { ...patch, restaurant: restaurantId } : patch;
  const res = await apiFetch('/api/v1/printing/routing/', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not save the routing.'));
  return res.json();
}

export async function fetchPrintStatus(restaurantId?: number): Promise<PrintStatus> {
  const qs = restaurantId ? `?restaurant=${restaurantId}` : '';
  const res = await apiFetch(`/api/v1/printing/status/${qs}`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load printer status.'));
  return res.json();
}

// ── printers ──────────────────────────────────────────────────────────────

export async function fetchPrinters(): Promise<Printer[]> {
  const res = await apiFetch('/api/v1/printing/printers/?page_size=100');
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load printers.'));
  const data = await res.json();
  return Array.isArray(data) ? data : data.results ?? [];
}

export async function createPrinter(input: PrinterInput): Promise<Printer> {
  const res = await apiFetch('/api/v1/printing/printers/', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not add the printer.'));
  return res.json();
}

export async function updatePrinter(id: number, input: PrinterInput): Promise<Printer> {
  const res = await apiFetch(`/api/v1/printing/printers/${id}/`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not update the printer.'));
  return res.json();
}

export async function deletePrinter(id: number): Promise<{ disabled?: boolean; detail?: string }> {
  const res = await apiFetch(`/api/v1/printing/printers/${id}/`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not remove the printer.'));
  return res.json().catch(() => ({}));
}

export async function testPrinter(id: number): Promise<PrintJob> {
  const res = await apiFetch(`/api/v1/printing/printers/${id}/test/`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not queue the test print.'));
  return res.json();
}

export async function previewPrinter(
  id: number,
  orderId?: number | null,
): Promise<TicketPayload> {
  const res = await apiFetch(`/api/v1/printing/printers/${id}/preview/`, {
    method: 'POST',
    body: JSON.stringify(orderId ? { order: orderId } : {}),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not render the preview.'));
  return res.json();
}

// ── agents ────────────────────────────────────────────────────────────────

export async function fetchAgents(): Promise<PrintAgent[]> {
  const res = await apiFetch('/api/v1/printing/agents/?page_size=100');
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load print agents.'));
  const data = await res.json();
  return Array.isArray(data) ? data : data.results ?? [];
}

export async function createAgent(name: string): Promise<PrintAgent> {
  const res = await apiFetch('/api/v1/printing/agents/', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not create the agent.'));
  return res.json();
}

export async function rotateAgentToken(id: number): Promise<PrintAgent> {
  const res = await apiFetch(`/api/v1/printing/agents/${id}/rotate-token/`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not rotate the token.'));
  return res.json();
}

export async function revokeAgent(id: number): Promise<void> {
  const res = await apiFetch(`/api/v1/printing/agents/${id}/`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not revoke the agent.'));
}

/**
 * Delete a revoked agent for good.
 *
 * Revoking only stops the token working; the row stays so you can see what it
 * printed. Without this the list grows one dead agent per re-pairing for the
 * life of the restaurant. Only a revoked agent can be deleted — the server
 * refuses a live one, because that would stop printing silently.
 */
export async function purgeAgent(id: number): Promise<void> {
  const res = await apiFetch(`/api/v1/printing/agents/${id}/purge/`, { method: 'DELETE' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not delete the agent.'));
}

/**
 * Ask one agent to reload config and reconnect.
 *
 * Asynchronous by necessity: the agent only makes outbound calls, so nothing can
 * dial into a counter PC. The request waits on the server and is delivered on the
 * agent's next heartbeat (~30 s) — which is also why this is not a lie when the
 * machine is briefly offline. Allowed from the agent card only.
 */
export async function restartAgent(id: number): Promise<PrintAgent> {
  const res = await apiFetch(`/api/v1/printing/agents/${id}/restart/`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not restart the agent.'));
  return res.json();
}

/**
 * Ask one agent to apply the published release now.
 *
 * This is the canary: a whole fleet auto-updates from 1.7.1 on, but a release is
 * proven on one counter PC first. The command waits on the server for the next
 * heartbeat (~30 s), and is refused when the server's kill switch is off or the
 * machine is too old to self-update (`requires_reinstall`).
 */
export async function updateAgent(id: number): Promise<PrintAgent> {
  const res = await apiFetch(`/api/v1/printing/agents/${id}/update/`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not request the update.'));
  return res.json();
}

/** Ask one agent to report what it sees right now, instead of waiting a beat. */
export async function requestAgentStatus(id: number): Promise<PrintAgent> {
  const res = await apiFetch(`/api/v1/printing/agents/${id}/status/`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not request the status.'));
  return res.json();
}

// ── jobs ──────────────────────────────────────────────────────────────────

export async function fetchPrintJobs(params: {
  status?: string;
  kind?: string;
  order?: number;
  printer?: number;
  unprinted?: boolean;
  /** Rows to return; the history tab asks for more than the queue does. */
  limit?: number;
} = {}): Promise<PrintJob[]> {
  const qs = new URLSearchParams();
  qs.set('page_size', String(params.limit ?? 50));
  if (params.status) qs.set('status', params.status);
  if (params.kind) qs.set('kind', params.kind);
  if (params.order) qs.set('order', String(params.order));
  if (params.printer) qs.set('printer', String(params.printer));
  if (params.unprinted) qs.set('unprinted', '1');
  const res = await apiFetch(`/api/v1/printing/jobs/?${qs.toString()}`);
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load print jobs.'));
  const data = await res.json();
  return Array.isArray(data) ? data : data.results ?? [];
}

export async function retryPrintJob(id: number): Promise<PrintJob> {
  const res = await apiFetch(`/api/v1/printing/jobs/${id}/retry/`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not retry the ticket.'));
  return res.json();
}

export async function cancelPrintJob(id: number): Promise<PrintJob> {
  const res = await apiFetch(`/api/v1/printing/jobs/${id}/cancel/`, { method: 'POST' });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not cancel the ticket.'));
  return res.json();
}

/**
 * Print (or reprint) a ticket for one order.
 *
 * Works even with no printer configured: the ticket lands in the outbox and the
 * counter page prints it, which is the zero-install path.
 */
export async function printOrderTicket(
  orderId: number,
  /**
   * `kot` reprints the whole order (escape hatch), `addon` prints only the
   * batches the kitchen has not received (dedupe-safe), `bill` is a bill copy.
   */
  kind: 'kot' | 'addon' | 'bill' | 'estimate' = 'kot',
  printerId?: number,
): Promise<PrintJob[]> {
  const res = await apiFetch(`/api/v1/printing/orders/${orderId}/ticket/`, {
    method: 'POST',
    body: JSON.stringify({ kind, ...(printerId ? { printer: printerId } : {}) }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not queue the ticket.'));
  return res.json();
}

/** Tickets waiting for a printer the *browser* handles (no agent installed). */
export async function fetchBrowserOutbox(): Promise<PrintJob[]> {
  const res = await apiFetch('/api/v1/printing/jobs/outbox/');
  if (!res.ok) throw new Error(await errorMessage(res, 'Failed to load the print outbox.'));
  return res.json();
}

/**
 * Claim a browser ticket *before* printing it.
 *
 * Returns true only for the tab that won the claim, so any number of open
 * kitchen tabs print one ticket exactly once. A 409 means another tab got there
 * first — that is a normal outcome, not an error, so it returns false rather
 * than throwing and the caller skips the ticket silently.
 */
export async function claimBrowserJob(id: number): Promise<boolean> {
  const res = await apiFetch(`/api/v1/printing/jobs/${id}/claim/`, { method: 'POST' });
  if (res.status === 409) return false;
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not claim the ticket.'));
  return true;
}

export async function ackBrowserJob(id: number, ok = true, error = ''): Promise<PrintJob> {
  const res = await apiFetch(`/api/v1/printing/jobs/${id}/ack/`, {
    method: 'POST',
    body: JSON.stringify({ ok, error }),
  });
  if (!res.ok) throw new Error(await errorMessage(res, 'Could not acknowledge the ticket.'));
  return res.json();
}

/**
 * Print a bill the right way for this outlet.
 *
 * Once automatic printing is configured, pressing "Print Bill" should use the
 * configured counter printer instead of the browser's print dialog — otherwise
 * the counter still has to pick a printer by hand, which is exactly the chore
 * this feature exists to remove. When printing is off, a printer is missing or
 * the counter printer is not reachable, this falls back to the original browser
 * printing so nothing is ever blocked.
 *
 * @returns how the bill was printed, so the caller can tell the operator.
 */
/**
 * Counter printers that can be sent a job directly.
 *
 * `browser_print` is excluded on purpose: that driver *means* "the counter page
 * prints this one", so routing a job to it would strand the ticket.
 */
function directCounterPrinters(status: PrintStatus) {
  return (status.printers ?? []).filter(
    (printer) =>
      printer.enabled && printer.station === 'counter' && printer.driver !== 'browser_print',
  );
}

// ── terminal identity ──────────────────────────────────────────────────────

/**
 * Which counter PC this browser is.
 *
 * Two billing counters share the `counter` station, so "print the bill" is
 * ambiguous until a machine knows which counter it is. The choice is stored per
 * browser — each counter PC is set once under Printers → "This counter PC" —
 * and sent with every settle and bill print, so the receipt comes out where the
 * cashier is standing. localStorage rather than the account on purpose: the
 * same login can be used at either counter, but a PC never moves.
 */
const TERMINAL_AGENT_KEY = 'printing.terminal.agentId';

export function getTerminalAgentId(): number | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(TERMINAL_AGENT_KEY);
  const value = Number(raw);
  return raw && Number.isFinite(value) && value > 0 ? value : null;
}

export function setTerminalAgentId(agentId: number | null): void {
  if (typeof window === 'undefined') return;
  if (agentId) window.localStorage.setItem(TERMINAL_AGENT_KEY, String(agentId));
  else window.localStorage.removeItem(TERMINAL_AGENT_KEY);
}

/**
 * Where the locally-installed Print Bridge answers "which terminal am I?".
 *
 * Must match `DEFAULT_PORT` in `print_bridge/src/terminal.js`. The agent binds
 * this to 127.0.0.1 only, so it is reachable from this counter PC and nowhere
 * else. `http://127.0.0.1` is a potentially-trustworthy origin, so an HTTPS page
 * calling it is not treated as mixed content.
 */
const TERMINAL_PROBE_URL = 'http://127.0.0.1:17390/';

/**
 * Ask the local Print Bridge which counter this PC is.
 *
 * Returns the agent id, or null when no agent is running here, the port is
 * blocked, or the browser declines the call. Never throws and never waits long:
 * this is a shortcut for the operator, not a dependency of the counter.
 */
export async function detectTerminalAgentId(timeoutMs = 1200): Promise<number | null> {
  if (typeof window === 'undefined') return null;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(TERMINAL_PROBE_URL, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = (await res.json()) as { print_bridge?: boolean; agent_id?: number | null };
    const id = Number(data?.agent_id);
    return data?.print_bridge && Number.isFinite(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

/**
 * The terminal this browser should bill from: the saved choice, else whatever
 * the local agent reports, else null so the caller can ask once.
 *
 * A saved id that is no longer among the outlet's agents (the machine was
 * re-paired or purged) is forgotten and re-detected, so a stale binding can
 * never keep sending bills to a printer that no longer exists.
 */
export async function resolveTerminalAgentId(
  knownAgentIds?: number[],
): Promise<number | null> {
  const isValid = (id: number | null): id is number =>
    !!id && (!knownAgentIds || knownAgentIds.includes(id));

  let saved = getTerminalAgentId();
  if (saved && knownAgentIds && !isValid(saved)) {
    setTerminalAgentId(null);
    saved = null;
  }
  if (saved) return saved;

  const detected = await detectTerminalAgentId();
  if (isValid(detected)) {
    setTerminalAgentId(detected);
    return detected;
  }
  return null;
}

/**
 * A manual "print bill" / "print estimated bill" press always prefers the
 * configured counter printer over the OS print dialog.
 *
 * The master `printing_enabled` switch governs *automatic* printing (KOTs, an
 * auto bill copy). It must not send an operator who explicitly presses Print to
 * the browser dialog when a billing printer is already added — which is exactly
 * the chore this path exists to remove. Only a genuinely missing/disabled
 * counter printer falls back to the browser.
 */
async function printOnCounterPrinter(
  orderId: number,
  kind: 'bill' | 'estimate',
): Promise<boolean> {
  try {
    const status = await fetchPrintStatus();
    const printers = directCounterPrinters(status);
    // This PC's own counter printer first: the bill belongs at the counter the
    // cashier is standing at, not whichever counter is listed first. Then the
    // station default, then any online counter, then anything — so a counter
    // that has not been told which PC it is still gets its bill.
    const terminalAgent = getTerminalAgentId();
    const terminalPrinter = terminalAgent
      ? printers.find((printer) => printer.agent === terminalAgent)
      : undefined;
    const target =
      terminalPrinter ??
      printers.find((printer) => printer.is_default_for_station) ??
      printers.find((printer) => printer.status === 'online') ??
      printers[0];
    if (target) {
      await printOrderTicket(orderId, kind, target.id);
      return true;
    }
  } catch {
    /* not configured, offline, or not permitted — fall back to the browser */
  }
  return false;
}

export async function printBillSmart(
  orderId: number,
  /** Either the existing `BillPayload` or the admin bill shape — both render fine. */
  bill: unknown,
): Promise<'printer' | 'browser'> {
  if (await printOnCounterPrinter(orderId, 'bill')) return 'printer';
  printBill(bill as BillPayload);
  return 'browser';
}

/**
 * Print an **estimated** bill (no settle, no invoice number).
 *
 * A waiter hands this to the guest before payment — useful when the guest pays
 * part online and part cash and needs the figure first. Prefers the counter
 * printer, and otherwise opens the same browser receipt stamped as an estimate.
 */
export async function printEstimatedBillSmart(
  orderId: number,
  /** Either the existing `BillPayload` or the admin bill shape — both render fine. */
  bill: unknown,
): Promise<'printer' | 'browser'> {
  if (await printOnCounterPrinter(orderId, 'estimate')) return 'printer';
  printBill({ ...(bill as BillPayload), estimate: true });
  return 'browser';
}

// ── browser printing ──────────────────────────────────────────────────────

/**
 * Print rendered ticket HTML through a hidden iframe.
 *
 * Same approach as the existing bill printing: no popup, so no popup blocker
 * and the app's own CSS is untouched. Used for the `browser_print` driver and
 * as the fallback when the Print Bridge is offline.
 *
 * @returns whether a print was actually started. A ticket with no rendered
 * HTML prints nothing, and the caller must not treat that as done (see
 * `BrowserPrintQueue`).
 */
export function printTicketHtml(html: string): boolean {
  if (typeof document === 'undefined' || !html) return false;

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
    iframe.remove();
    return false;
  }

  let printed = false;
  const doPrint = () => {
    if (printed) return;
    printed = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 1500);
    }
  };

  doc.open();
  doc.write(html);
  doc.close();

  iframe.onload = doPrint;
  window.setTimeout(doPrint, 400);
  return true;
}
