'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, AlertCircle, CheckCircle2, Copy, Download, Loader2, Plus, Printer as PrinterIcon,
  RefreshCw, RotateCw, ScanLine, Trash2, TriangleAlert, Zap,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useRealtimeStream } from '@/components/restaurant-admin/RealtimeProvider';
import { useRequirePermission } from '@/hooks/usePermission';
import {
  ackBrowserJob, cancelPrintJob, createAgent, createPrinter, deletePrinter, DRIVER_META,
  fetchAgents, fetchItemRouting, fetchPrinters, fetchPrintJobs, fetchPrintSettings, previewPrinter,
  printTicketHtml, purgeAgent, requestAgentStatus, restartAgent, retryPrintJob, revokeAgent,
  rotateAgentToken, saveItemRouting, testPrinter, updateAgent, updatePrinter, updatePrintSettings,
  getTerminalAgentId, setTerminalAgentId,
  PRINT_MODE_META,
  type ItemRouting, ItemRoutingPatch, PrintAgent, PrintJob, PrintMode, PrintPolicy, Printer,
  PrinterDriver, PrinterStation, RoutingStation, type TicketPayload,
} from '@/lib/printing';

// The API base URL the Print Bridge agent authenticates against. In production
// this is a *different host* from the dashboard (site: yourdomain.com, API:
// api.yourdomain.com), and the most common install failure is typing the
// dashboard's own address here. So show the real value at pairing time.
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

/**
 * Safety-net poll, not the trigger.
 *
 * The page refreshes on the server's `print_status_changed` event; this only
 * exists so an event dropped while the SSE stream was reconnecting heals itself.
 * One minute because the agent badges are time-based (an agent is offline 90 s
 * after its last heartbeat, with no event to announce it).
 */
const FALLBACK_POLL_MS = 60000;

type Tab = 'printers' | 'agents' | 'routing' | 'rules' | 'queue' | 'history';

/**
 * Apply a routing patch locally so a dropdown does not snap back while the save
 * is in flight (the server response is then re-fetched for `effective_station`).
 */
function applyRoutingLocally(current: ItemRouting, patch: ItemRoutingPatch): ItemRouting {
  const categories = current.categories.map((category) => {
    const categoryChange = patch.categories?.find((entry) => entry.id === category.id);
    const items = category.items.map((item) => {
      const itemChange = patch.items?.find((entry) => entry.id === item.id);
      return itemChange ? { ...item, print_station: itemChange.print_station } : item;
    });
    return categoryChange
      ? { ...category, print_station: categoryChange.print_station, items }
      : { ...category, items };
  });
  return {
    ...current,
    fallback_unrouted_to_kitchen:
      patch.fallback_unrouted_to_kitchen ?? current.fallback_unrouted_to_kitchen,
    categories,
  };
}

/** One entry per job status the history can be filtered to. */
const JOB_STATUS_FILTERS: { value: string; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'done', label: 'Printed' },
  { value: 'failed', label: 'Failed' },
  { value: 'queued', label: 'Queued' },
  { value: 'claimed', label: 'Claimed' },
  { value: 'cancelled', label: 'Cancelled' },
];

interface PrinterDraft {
  id?: number;
  name: string;
  station: PrinterStation;
  driver: PrinterDriver;
  agent: number | null;
  /** The driver's primary target value (IP, printer name, queue, port, address). */
  targetValue: string;
  port: string;
  /** Only meaningful for queue-backed drivers — see DRIVER_META[d].printMode. */
  printMode: PrintMode;
  paper_width: '58mm' | '80mm';
  copies: number;
  price_visible: boolean;
  is_default_for_station: boolean;
  label_override: string;
  enabled: boolean;
}

const EMPTY_DRAFT: PrinterDraft = {
  name: '',
  station: 'kitchen',
  driver: 'network_raw',
  agent: null,
  targetValue: '',
  port: '9100',
  printMode: 'auto',
  paper_width: '80mm',
  copies: 1,
  price_visible: false,
  is_default_for_station: false,
  label_override: '',
  enabled: true,
};

const STATION_META: { value: PrinterStation; label: string; help: string }[] = [
  { value: 'kitchen', label: 'Kitchen', help: 'Gets the order tickets when an order arrives or is approved.' },
  { value: 'counter', label: 'Billing counter', help: 'Bills and receipts printed at the counter.' },
  { value: 'bar', label: 'Bar', help: 'Optional: a second kitchen-side station.' },
  { value: 'expo', label: 'Expo / pass', help: 'Optional: a pass printer for the runner.' },
];

const STATUS_META: Record<string, { label: string; cls: string }> = {
  online: { label: 'Online', cls: 'bg-emerald-100 text-emerald-800' },
  offline: { label: 'Agent offline', cls: 'bg-rose-100 text-rose-700' },
  error: { label: 'Printer error', cls: 'bg-rose-100 text-rose-700' },
  unconfigured: { label: 'No agent yet', cls: 'bg-amber-100 text-amber-800' },
  browser: { label: 'Browser print', cls: 'bg-sky-100 text-sky-800' },
  unknown: { label: 'Not tested', cls: 'bg-gray-100 text-gray-700' },
};

/**
 * One *event* that fires while automatic printing is on.
 *
 * The master switch (``printing_enabled``) is deliberately **not** in this list
 * and is rendered on its own: it turns the whole feature on or off, so sitting it
 * beside "print on arrival" made the two read as the same option. Everything here
 * only has an effect while the master switch is on.
 */
const EVENT_TOGGLES: { key: keyof PrintPolicy; label: string; help: string }[] = [
  {
    key: 'print_kot_on_new_order',
    label: 'Fire the kitchen ticket the moment a new order arrives',
    help: 'A QR table order or a walk-in taken at the counter prints as soon as it is placed, so the kitchen never has to watch a screen. Off, the kitchen only gets it when somebody presses Send to kitchen.',
  },
  {
    key: 'hold_online_kot_until_approval',
    label: 'Wait for approval on delivery/takeaway orders',
    help: 'Online orders (no table) print only after somebody approves them, instead of printing at checkout.',
  },
  {
    key: 'print_kot_on_online_approval',
    label: 'Print when an online order is approved',
    help: 'The kitchen ticket goes out the moment the order is accepted — even if nobody opened the dashboard before that.',
  },
  {
    key: 'print_kot_on_new_batch',
    label: 'Print an ADD-ON ticket when a guest orders more',
    help: 'Only the newly added items are printed, marked ADD-ON, so the line knows what changed.',
  },
  {
    key: 'print_void_on_cancel',
    label: 'Print a VOID slip when an order is cancelled',
    help: 'Stops the kitchen from cooking a cancelled order.',
  },
  {
    key: 'auto_bill_copy_on_settle',
    label: 'Print a bill copy automatically when an order is settled',
    help: 'Off (recommended) keeps the bill on demand, so paper is not wasted on every table.',
  },
];

function targetKeyFor(driver: PrinterDriver): string | undefined {
  return DRIVER_META[driver]?.targetKey;
}

/** The print mode a saved printer is using, defaulting to what the agent does. */
function printModeFor(printer: Printer): PrintMode {
  const value = String(
    (printer.driver_options as Record<string, unknown> | null)?.print_mode ?? '',
  ).trim().toLowerCase();
  return value === 'raw' || value === 'text' ? value : 'auto';
}

/**
 * A short "where does it point" label for a printer card.
 *
 * Two billing counters may share the name "Billing," so the target (IP:port,
 * Windows printer name, CUPS queue, …) is what actually tells them apart on
 * screen. Empty for a browser printer, which prints to whatever the counter PC
 * has as its OS default.
 */
function describePrinterTarget(printer: Printer): string {
  if (printer.driver === 'browser_print') return 'OS default printer';
  const meta = DRIVER_META[printer.driver];
  const target = (printer.target ?? {}) as Record<string, unknown>;
  const key = meta?.targetKey;
  const value = key ? String(target[key] ?? '').trim() : '';
  if (!value) return '';
  if (printer.driver === 'network_raw' || printer.driver === 'direct_network') {
    return target.port ? `${value}:${target.port}` : value;
  }
  return value;
}

/** "40 s ago" / "3 min ago" — how old the agent's status report is. */
function agoLabel(iso: string | null): string {
  if (!iso) return 'never';
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `${seconds} s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  return `${Math.round(seconds / 3600)} h ago`;
}

/** "2 h 5 min" — how long that agent process has been up. */
function uptimeLabel(seconds?: number): string {
  if (seconds == null) return '—';
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  const minutes = Math.round((seconds % 3600) / 60);
  return `${Math.floor(seconds / 3600)} h ${minutes} min`;
}

/** A local date + time for a history row. */
function whenLabel(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

/** Colour a job's status pill: printed is good, failed is loud, the rest wait. */
function jobStatusTone(status: PrintJob['status']): string {
  switch (status) {
    case 'done':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'failed':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'cancelled':
      return 'border-gray-200 bg-gray-100 text-gray-600';
    case 'claimed':
      return 'border-sky-200 bg-sky-50 text-sky-700';
    default:
      return 'border-amber-200 bg-amber-50 text-amber-800';
  }
}

export default function PrintersPage() {
  useRequirePermission('operationsSettings');
  const realtime = useRealtimeStream();

  const [policy, setPolicy] = useState<PrintPolicy | null>(null);
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [agents, setAgents] = useState<PrintAgent[]>([]);
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [history, setHistory] = useState<PrintJob[]>([]);
  const [historyStatus, setHistoryStatus] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('printers');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [routing, setRouting] = useState<ItemRouting | null>(null);
  const [routingBusy, setRoutingBusy] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState<number | null>(null);

  const [draft, setDraft] = useState<PrinterDraft | null>(null);
  // Save errors belong *inside* the dialog: the page-level banner sits behind
  // the modal overlay, so a 400 there would look like nothing happened.
  const [draftError, setDraftError] = useState('');
  // Which counter PC this browser is. Read after mount (localStorage is not
  // available during SSR), and written back whenever the operator changes it.
  const [terminalAgentId, setTerminalAgentIdState] = useState<number | null>(null);
  const [newToken, setNewToken] = useState<{ name: string; token: string } | null>(null);
  const [preview, setPreview] = useState<{ printer: string; ticket: TicketPayload } | null>(null);

  const load = useCallback(async () => {
    try {
      const [nextPolicy, nextPrinters, nextAgents, nextJobs] = await Promise.all([
        fetchPrintSettings(),
        fetchPrinters(),
        fetchAgents(),
        fetchPrintJobs({ unprinted: true }),
      ]);
      setPolicy(nextPolicy);
      setPrinters(nextPrinters);
      setAgents(nextAgents);
      setJobs(nextJobs);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load printing settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setTerminalAgentIdState(getTerminalAgentId());
  }, []);

  /**
   * Live board: the unprinted queue ("did it actually come out of the printer?"),
   * plus agents and printers.
   *
   * This used to poll every 15 seconds from every open tab, which is three list
   * endpoints per admin — the busiest thing printing did, and it scaled with the
   * number of people watching rather than with the work. The server already
   * publishes `print_status_changed` when a ticket is created or acknowledged and
   * when a printer's health actually moves (see `notify_print_status_changed`),
   * so the page subscribes to that and keeps a slow poll as a safety net for a
   * dropped event. Presence is the exception the poll exists for: an agent going
   * offline is time-based, not an event, so a minute is the longest the badge may
   * be wrong by.
   */
  const refreshLive = useCallback(async () => {
    try {
      const [nextPrinters, nextAgents, nextJobs] = await Promise.all([
        fetchPrinters(),
        fetchAgents(),
        fetchPrintJobs({ unprinted: true }),
      ]);
      setPrinters(nextPrinters);
      setAgents(nextAgents);
      setJobs(nextJobs);
    } catch {
      /* ignore — the next tick retries */
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      refreshLive();
    }, FALLBACK_POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshLive();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshLive]);

  /**
   * The full ticket history (every status), loaded only while its tab is open.
   *
   * The live board deliberately fetches only the unprinted queue, so an operator
   * with the Printers tab open is not paying for a hundred finished rows every
   * minute. History is loaded on demand and re-filtered server-side.
   */
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      setHistory(
        await fetchPrintJobs({ status: historyStatus || undefined, limit: 100 }),
      );
    } catch {
      /* informational — the next open retries */
    } finally {
      setHistoryLoading(false);
    }
  }, [historyStatus]);

  useEffect(() => {
    if (tab === 'history') loadHistory();
  }, [tab, loadHistory]);

  /**
   * Which printer each item goes to, loaded on first open of the tab.
   *
   * Deliberately not part of `load()`: a menu can be a hundred rows, and this
   * screen is only opened when routing is actually being changed.
   */
  const loadRouting = useCallback(async () => {
    try {
      setRouting(await fetchItemRouting());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load item routing.');
    }
  }, []);

  useEffect(() => {
    if (tab === 'routing' && routing === null) loadRouting();
  }, [tab, routing, loadRouting]);

  /** Save a routing change, updating the screen immediately and on success. */
  const applyRouting = async (patch: ItemRoutingPatch) => {
    if (!routing) return;
    const previous = routing;
    setRouting(applyRoutingLocally(routing, patch));
    setRoutingBusy(true);
    try {
      await saveItemRouting(patch);
      await loadRouting();
      flash('Routing saved.');
    } catch (err) {
      setRouting(previous);
      setError(err instanceof Error ? err.message : 'Could not save the routing.');
    } finally {
      setRoutingBusy(false);
    }
  };

  // A ticket appeared, was printed or dropped, or a printer's health moved.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe('print_status_changed', refreshLive);
    return () => {
      try {
        unsubscribe();
      } catch {
        /* noop */
      }
    };
  }, [realtime, refreshLive]);

  // "This ticket never printed" arrives as a notification, not a status change.
  useEffect(() => {
    if (!realtime) return;
    const unsubscribe = realtime.subscribe(
      'notification',
      (payload: { notification_type?: string; type?: string }) => {
        const kind = payload?.notification_type || payload?.type;
        if (kind === 'print_failed') refreshLive();
      },
    );
    return () => {
      try {
        unsubscribe();
      } catch {
        /* noop */
      }
    };
  }, [realtime, refreshLive]);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(''), 5000);
  };

  const savePolicy = async (patch: Partial<PrintPolicy>) => {
    if (!policy) return;
    const previous = policy;
    setPolicy({ ...policy, ...patch } as PrintPolicy);
    try {
      setPolicy(await updatePrintSettings(patch));
    } catch (err) {
      setPolicy(previous);
      setError(err instanceof Error ? err.message : 'Could not save the setting.');
    }
  };

  const activeAgents = useMemo(() => agents.filter((agent) => agent.is_active), [agents]);
  const kitchenPrinters = printers.filter((printer) => printer.station === 'kitchen');

  const openNewPrinter = () => {
    setError('');
    setDraftError('');
    setDraft({ ...EMPTY_DRAFT, agent: activeAgents[0]?.id ?? null });
  };

  const openEditPrinter = (printer: Printer) => {
    setError('');
    setDraftError('');
    const driver = printer.driver;
    const key = targetKeyFor(driver);
    setDraft({
      id: printer.id,
      name: printer.name,
      station: printer.station,
      driver,
      agent: printer.agent,
      targetValue: key ? String((printer.target as Record<string, unknown>)?.[key] ?? '') : '',
      port: String((printer.target as Record<string, unknown>)?.port ?? '9100'),
      printMode: printModeFor(printer),
      paper_width: printer.paper_width,
      copies: printer.copies,
      price_visible: printer.price_visible,
      is_default_for_station: printer.is_default_for_station,
      label_override: printer.label_override,
      enabled: printer.enabled,
    });
  };

  const submitDraft = async () => {
    if (!draft) return;
    const meta = DRIVER_META[draft.driver];
    const key = targetKeyFor(draft.driver);
    const target: Record<string, string | number> = {};
    if (key) target[key] = draft.targetValue.trim();
    if (draft.driver === 'network_raw' || draft.driver === 'direct_network') {
      target.port = Number(draft.port || 9100);
    }

    setBusy(true);
    setError('');
    setDraftError('');
    try {
      const payload = {
        name: draft.name.trim(),
        station: draft.station,
        driver: draft.driver,
        agent: meta.needsAgent ? draft.agent : null,
        target,
        // Only sent for the drivers it applies to: an unrelated printer keeps
        // whatever it had rather than being given an inert key.
        ...(meta.printMode ? { driver_options: { print_mode: draft.printMode } } : {}),
        paper_width: draft.paper_width,
        copies: draft.copies,
        price_visible: draft.price_visible,
        is_default_for_station: draft.is_default_for_station,
        label_override: draft.label_override.trim(),
        enabled: draft.enabled,
      };
      if (draft.id) {
        await updatePrinter(draft.id, payload);
        flash('Printer updated.');
      } else {
        await createPrinter(payload);
        flash('Printer added. Send a test print to confirm it works.');
      }
      setDraft(null);
      await load();
    } catch (err) {
      setDraftError(err instanceof Error ? err.message : 'Could not save the printer.');
    } finally {
      setBusy(false);
    }
  };

  const runTest = async (printer: Printer) => {
    setBusy(true);
    setError('');
    try {
      await testPrinter(printer.id);
      const usesAgent = DRIVER_META[printer.driver]?.needsAgent;
      flash(
        usesAgent
          ? `Test ticket queued for "${printer.name}" — it prints as soon as the counter PC picks it up.`
          : `Test ticket queued for "${printer.name}".`,
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not queue the test print.');
    } finally {
      setBusy(false);
    }
  };

  const showPreview = async (printer: Printer) => {
    setBusy(true);
    setError('');
    try {
      const ticket = await previewPrinter(printer.id);
      setPreview({ printer: printer.name, ticket });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not render the preview.');
    } finally {
      setBusy(false);
    }
  };

  const togglePrinter = async (printer: Printer) => {
    try {
      await updatePrinter(printer.id, { enabled: !printer.enabled });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the printer.');
    }
  };

  const removePrinter = async (printer: Printer) => {
    try {
      const result = await deletePrinter(printer.id);
      flash(result?.detail || 'Printer removed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the printer.');
    }
  };

  const addAgent = async () => {
    const name = window.prompt('Name this machine, e.g. "Counter PC"');
    if (!name) return;
    setBusy(true);
    setError('');
    try {
      const agent = await createAgent(name);
      setNewToken({ name: agent.name, token: agent.token ?? '' });
      await load();
      setTab('agents');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the agent.');
    } finally {
      setBusy(false);
    }
  };

  const rotate = async (agent: PrintAgent) => {
    setBusy(true);
    try {
      const updated = await rotateAgentToken(agent.id);
      setNewToken({ name: updated.name, token: updated.token ?? '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rotate the token.');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (agent: PrintAgent) => {
    if (!window.confirm(`Revoke "${agent.name}"? Its printers stop printing until a new agent is paired.`)) {
      return;
    }
    try {
      await revokeAgent(agent.id);
      flash('Agent revoked.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke the agent.');
    }
  };

  /**
   * Delete a revoked agent for good.
   *
   * Revoking stops its token working, which is what you want while you check
   * that printing really stopped — so the row stays until you say otherwise.
   * Without this step a machine that was repaired or replaced leaves a dead
   * agent in this list forever.
   */
  /**
   * Ask a counter PC to reload itself.
   *
   * There is no remote control here: the agent only makes outbound calls, so the
   * request waits on the server and is handed over on the agent's next heartbeat
   * (~30 s). That is also why the button is honest about a machine that is
   * switched off — nothing can reach it, and it will pick the request up when it
   * comes back, however long that is.
   */
  const restartAgentNow = async (agent: PrintAgent) => {
    setBusy(true);
    setError('');
    try {
      const updated = await restartAgent(agent.id);
      flash(updated.detail || 'Restart requested.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restart the agent.');
    } finally {
      setBusy(false);
    }
  };

  /**
   * Update one counter PC now, rather than waiting for the fleet to follow.
   *
   * The release is proven on one machine first: this queues the `update`
   * command, the agent applies it on its next check-in, and the badge flips to
   * "updating…" until the new version confirms by handshaking.
   */
  const updateAgentNow = async (agent: PrintAgent) => {
    setBusy(true);
    setError('');
    try {
      const updated = await updateAgent(agent.id);
      flash(updated.detail || 'Update requested — the machine applies it on its next check-in.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request the update.');
    } finally {
      setBusy(false);
    }
  };

  /** Get a fresh report now instead of waiting for the next heartbeat. */
  const checkAgentStatus = async (agent: PrintAgent) => {
    setBusy(true);
    setError('');
    try {
      const updated = await requestAgentStatus(agent.id);
      flash(updated.detail || 'Status check requested.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request the status.');
    } finally {
      setBusy(false);
    }
  };

  const purge = async (agent: PrintAgent) => {
    if (
      !window.confirm(
        `Delete "${agent.name}" for good? Its printers stay in the list but are switched off, and the tickets it printed keep their history.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await purgeAgent(agent.id);
      flash('Agent deleted.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the agent.');
    } finally {
      setBusy(false);
    }
  };

  const jobAction = async (job: PrintJob, action: 'retry' | 'cancel') => {
    try {
      if (action === 'retry') await retryPrintJob(job.id);
      else await cancelPrintJob(job.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the ticket.');
    }
  };

  /**
   * Print one queued ticket from this screen.
   *
   * A browser-print ticket left queued after printing from here would be picked
   * up by the counter board's outbox within seconds and come out a second time,
   * so it is acknowledged as soon as the print is handed to the browser.
   */
  const printJobHere = async (job: PrintJob) => {
    if (!printTicketHtml(job.payload?.html ?? '')) {
      setError('That ticket has no rendered content to print — use Retry to queue it again.');
      return;
    }
    if (job.driver !== 'browser_print') {
      flash('Sent to your printer. Drop the ticket once the paper comes out.');
      return;
    }
    try {
      await ackBrowserJob(job.id, true);
      flash('Printed here and cleared from the queue.');
      await load();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'It printed, but could not be cleared from the queue.',
      );
    }
  };

  const discoveredFor = (agentId: number | null) =>
    agents.find((agent) => agent.id === agentId)?.discovered_printers ?? [];

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-6 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading printers…
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-[#513012]">
            <PrinterIcon className="h-5 w-5" /> Printers
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-gray-500">
            Kitchen tickets print by themselves when an order arrives or is approved, so nobody has
            to watch the dashboard. Add one printer per machine at each station — an outlet with two
            billing counters configures both, and the one marked <em>default</em> is the one that
            prints automatically. Send a test ticket before service: whichever account is signed in
            on the counter PC, printing behaves the same.
          </p>
        </div>
        {tab === 'printers' && (
          <Button
            className="text-sm gap-2 bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24] disabled:opacity-50 disabled:text-white/70 dark:disabled:hover:bg-[#8B5A2B]"
            onClick={openNewPrinter}
            disabled={busy}
          >
            <Plus className="h-4 w-4" /> Add a printer
          </Button>
        )}
      </header>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" className="text-xs font-bold" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}

      {jobs.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-bold">
              {jobs.length} kitchen ticket{jobs.length > 1 ? 's' : ''} not printed yet
            </p>
            <p className="mt-0.5 text-xs">
              The counter is notified about these too. Open the Queue tab to retry or drop them.
            </p>
          </div>
          <button
            type="button"
            className="ml-auto text-xs font-bold underline"
            onClick={() => setTab('queue')}
          >
            Open queue
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['printers', `Printers (${printers.length})`],
            ['agents', `Print Bridge agents (${activeAgents.length})`],
            ['routing', 'Item routing'],
            ['rules', 'When to print'],
            ['queue', `Queue (${jobs.length})`],
            ['history', 'History'],
          ] as [Tab, string][]
        ).map(([key, label]) => (
         <button
  key={key}
  type="button"
  onClick={() => {
    // The printer form is a modal now: leaving the tab closes it rather than
    // leaving a half-filled draft hidden somewhere the user cannot see.
    setTab(key);
    setDraft(null);
  }}
  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
    tab === key
      ? 'bg-[#513012] text-white dark:bg-[#8B5A2B] dark:text-white'
      : 'border border-gray-200 bg-white text-[#513012]/70 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-amber-300/80 dark:hover:bg-gray-700'
  }`}
>
  {label}
</button>
        ))}
      </div>

      {/* ── Printers ───────────────────────────────────────────────────── */}
      {tab === 'printers' && (
        <section className="space-y-3">
          {/*
            Each counter PC says which counter it is, once. Two counters share
            the `counter` station, so without this a bill could come out at the
            other counter; with it the receipt follows the cashier. Stored in
            this browser only, because the same login may be used at either
            counter while a machine never moves.
          */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <p className="text-sm font-bold text-[#513012]">This counter PC</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-gray-500">
                  Which counter is this computer? Set it once on each counter PC. Bills and receipts
                  then print on <strong>this counter&apos;s</strong> printer, so a customer can pay at
                  either counter and get the slip where they queued. Saved on this computer only —
                  not on the login.
                </p>
                {activeAgents.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-800">
                    Pair a Print Bridge agent first (the <strong>agents</strong> tab below), then come
                    back and point this PC at it.
                  </p>
                )}
              </div>
              <select
                value={terminalAgentId ?? ''}
                onChange={(e) => {
                  const value = e.target.value ? Number(e.target.value) : null;
                  setTerminalAgentId(value);
                  setTerminalAgentIdState(value);
                }}
                className="h-9 max-w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
              >
                <option value="">Not set — use the default counter printer</option>
                {activeAgents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name}
                    {agent.is_online ? ' (online)' : ' (offline)'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {kitchenPrinters.length === 0 && (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-4 text-xs text-amber-900">
              <p className="font-bold">No kitchen printer yet</p>
              <p className="mt-1">
                Use <strong>Add a printer</strong> above. If you have not installed anything on the counter PC, choose
                <strong> Browser print</strong> — the counter page prints to the printer Windows has
                set as default, with no setup at all.
              </p>
            </div>
          )}

          {STATION_META.map((stationMeta) => {
            const stationPrinters = printers.filter(
              (printer) => printer.station === stationMeta.value,
            );
            if (stationPrinters.length === 0) return null;
            // With more than one printer at a station and none marked default,
            // every one of them auto-prints — say so, because that is how two
            // billing counters end up printing the same bill twice.
            const noDefault =
              stationPrinters.length > 1 &&
              !stationPrinters.some((printer) => printer.is_default_for_station);
            return (
              <div key={stationMeta.value} className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500">
                    {stationMeta.label}
                  </h2>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                    {stationPrinters.length}
                  </span>
                  {noDefault && (
                    <span className="text-[11px] text-amber-700">
                      No default set — every printer here prints automatically.
                    </span>
                  )}
                </div>
                {stationPrinters.map((printer) => {
            const status = STATUS_META[printer.status] ?? STATUS_META.unknown;
            const targetLabel = describePrinterTarget(printer);
            return (
              <article
                key={printer.id}
                className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-[#513012]">{printer.name}</h2>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${status.cls}`}>
                        {status.label}
                      </span>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-600">
                        {printer.station_label}
                      </span>
                      {printer.price_visible && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          prints prices
                        </span>
                      )}
                      {printer.is_default_for_station && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                          default for station
                        </span>
                      )}
                      {!printer.enabled && (
                        <span className="rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-bold text-gray-700">
                          disabled
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-gray-500">
                      {printer.driver_label}
                      {targetLabel ? ` · ${targetLabel}` : ''}
                      {' · '}{printer.paper_width} · {printer.copies} cop
                      {printer.copies > 1 ? 'ies' : 'y'}
                      {printer.agent_name ? ` · via ${printer.agent_name}` : ''}
                    </p>
                    {printer.last_error ? (
                      <p className="mt-1 text-[11px] font-semibold text-rose-700">
                        {printer.last_error}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" className="text-xs" onClick={() => runTest(printer)} disabled={busy}>
                      <Zap className="h-3.5 w-3.5" /> Test print
                    </Button>
                    <Button variant="outline" className="text-xs" onClick={() => showPreview(printer)} disabled={busy}>
                      Preview
                    </Button>
                    <Button variant="outline" className="text-xs" onClick={() => openEditPrinter(printer)}>
                      Edit
                    </Button>
                    <Button variant="outline" className="text-xs" onClick={() => togglePrinter(printer)}>
                      {printer.enabled ? 'Disable' : 'Enable'}
                    </Button>
                    <Button
                      variant="outline"
                      className="text-xs text-rose-700"
                      onClick={() => removePrinter(printer)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </article>
            );
                })}
              </div>
            );
          })}

          {/*
            The form is a modal, not a block appended below the list: editing the
            first printer used to drop the form a full page down, so the operator
            scrolled away from the card they were editing to reach the fields and
            the Save button.
          */}
          <Dialog open={draft !== null} onOpenChange={(open) => { if (!open) setDraft(null); }}>
            <DialogContent
              aria-describedby={undefined}
              className="max-h-[92vh] gap-0 overflow-hidden p-0 sm:max-w-2xl"
            >
              {draft && (
                <>
                  <div className="border-b border-gray-100 px-5 py-4">
                    <DialogTitle className="text-base font-bold text-[#513012]">
                      {draft.id ? 'Edit printer' : 'Add a printer'}
                    </DialogTitle>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-gray-500">
                      {draft.id
                        ? 'Saved changes apply from the next ticket — send a test print to confirm.'
                        : 'Add one printer per machine at this station — a second billing counter is fine. Send a test print before service.'}
                    </p>
                  </div>

                  {draftError && (
                    <div className="mx-5 mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span className="flex-1">{draftError}</span>
                    </div>
                  )}

                  <div className="max-h-[62vh] overflow-y-auto px-5 py-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Name</Label>
                  <Input
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Kitchen printer"
                    className="h-9"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Station</Label>
                  <select
                    value={draft.station}
                    onChange={(e) => setDraft({ ...draft, station: e.target.value as PrinterStation })}
                    className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
                  >
                    {STATION_META.map((station) => (
                      <option key={station.value} value={station.value}>
                        {station.label} — {station.help}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-semibold text-gray-700">How is it connected?</Label>
                  <select
                    value={draft.driver}
                    onChange={(e) => {
                      const driver = e.target.value as PrinterDriver;
                      setDraft({
                        ...draft,
                        driver,
                        targetValue: '',
                        agent: DRIVER_META[driver]?.needsAgent ? draft.agent : null,
                      });
                    }}
                    className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
                  >
                    {(Object.keys(DRIVER_META) as PrinterDriver[]).map((driver) => (
                      <option key={driver} value={driver}>
                        {DRIVER_META[driver].label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-gray-500">{DRIVER_META[draft.driver].help}</p>
                </div>

                {DRIVER_META[draft.driver].needsAgent && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-gray-700">Which machine prints it?</Label>
                    {activeAgents.length === 0 ? (
                      <p className="rounded-xl border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-900">
                        No agent paired yet. Save this after pairing one under the
                        <strong> Print Bridge agents</strong> tab, or switch this printer to
                        <strong> Browser print</strong>.
                      </p>
                    ) : (
                      <select
                        value={draft.agent ?? ''}
                        onChange={(e) =>
                          setDraft({ ...draft, agent: e.target.value ? Number(e.target.value) : null })
                        }
                        className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
                      >
                        <option value="">Select a machine…</option>
                        {activeAgents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.name}
                            {agent.is_online ? ' (online)' : ' (offline)'}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {targetKeyFor(draft.driver) && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-gray-700">
                      {DRIVER_META[draft.driver].targetLabel}
                    </Label>
                    <Input
                      value={draft.targetValue}
                      onChange={(e) => setDraft({ ...draft, targetValue: e.target.value })}
                      placeholder={
                        draft.driver === 'network_raw' || draft.driver === 'direct_network'
                          ? '192.168.1.50'
                          : draft.driver === 'windows_spool'
                            ? 'EPSON TM-T82 Receipt'
                            : ''
                      }
                      list={`discovered-${draft.agent ?? 'none'}`}
                      className="h-9"
                    />
                    {/* Offer whatever the agent actually found on that machine. */}
                    <datalist id={`discovered-${draft.agent ?? 'none'}`}>
                      {discoveredFor(draft.agent).map((found, index) => (
                        <option
                          key={`${found.name ?? index}`}
                          value={
                            String(
                              (found.target as Record<string, unknown>)?.[
                                targetKeyFor((found.driver as PrinterDriver) ?? draft.driver) ?? 'host'
                              ] ?? found.name ?? '',
                            )
                          }
                        />
                      ))}
                    </datalist>
                  </div>
                )}

                {DRIVER_META[draft.driver].printMode && (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label className="text-xs font-semibold text-gray-700">
                      How should the ticket be sent?
                    </Label>
                    <select
                      value={draft.printMode}
                      onChange={(e) =>
                        setDraft({ ...draft, printMode: e.target.value as PrintMode })
                      }
                      className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
                    >
                      {PRINT_MODE_META.map((mode) => (
                        <option key={mode.value} value={mode.value}>
                          {mode.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-gray-500">
                      {PRINT_MODE_META.find((mode) => mode.value === draft.printMode)?.help}
                    </p>
                  </div>
                )}

                {(draft.driver === 'network_raw' || draft.driver === 'direct_network') && (
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold text-gray-700">Port</Label>
                    <Input
                      value={draft.port}
                      onChange={(e) => setDraft({ ...draft, port: e.target.value })}
                      className="h-9 w-28"
                    />
                    <p className="text-[11px] text-gray-500">9100 is the standard raw printing port.</p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Paper width</Label>
                  <select
                    value={draft.paper_width}
                    onChange={(e) =>
                      setDraft({ ...draft, paper_width: e.target.value as '58mm' | '80mm' })
                    }
                    className="h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
                  >
                    <option value="80mm">80 mm (standard)</option>
                    <option value="58mm">58 mm (small)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Copies per ticket</Label>
                  <Input
                    type="number"
                    min={1}
                    max={3}
                    value={String(draft.copies)}
                    onChange={(e) => setDraft({ ...draft, copies: Number(e.target.value || 1) })}
                    className="h-9 w-24"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-gray-700">Header label (optional)</Label>
                  <Input
                    value={draft.label_override}
                    onChange={(e) => setDraft({ ...draft, label_override: e.target.value })}
                    placeholder="e.g. GRILL or BAR"
                    className="h-9"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-3">
                <div className="flex items-start justify-between gap-4 rounded-xl border border-gray-100 bg-white p-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-800">Print prices on this printer</p>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      Leave off for a kitchen printer — prices are then removed on the server, so a
                      cook can never see them.
                    </p>
                  </div>
                  <Switch
                    checked={draft.price_visible}
                    onCheckedChange={(checked) => setDraft({ ...draft, price_visible: checked })}
                  />
                </div>

                <div className="flex items-start justify-between gap-4 rounded-xl border border-gray-100 bg-white p-3">
                  <div>
                    <p className="text-sm font-semibold text-gray-800">
                      Default printer for this station (the one that prints automatically)
                    </p>
                    <p className="mt-0.5 text-[11px] text-gray-500">
                      When a station has more than one printer, only the default prints tickets by
                      itself — the others stay for manual reprints and test prints. Leave this off
                      on a single printer; if none is marked here, every printer at the station
                      prints.
                    </p>
                  </div>
                  <Switch
                    checked={draft.is_default_for_station}
                    onCheckedChange={(checked) =>
                      setDraft({ ...draft, is_default_for_station: checked })
                    }
                  />
                </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 bg-gray-50 px-5 py-3">
                    <span className="mr-auto truncate text-[11px] text-gray-500">
                      {draft.id ? `Editing “${draft.name || 'printer'}”` : 'Not saved yet'}
                    </span>
                    <Button
                      variant="outline"
                      className="text-sm"
                      onClick={() => setDraft(null)}
                      disabled={busy}
                    >
                      Cancel
                    </Button>
                    <Button
                      className="text-sm"
                      style={{ background: '#513012' }}
                      onClick={submitDraft}
                      disabled={busy || !draft.name.trim()}
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {draft.id ? 'Save printer' : 'Add printer'}
                    </Button>
                  </div>
                </>
              )}
            </DialogContent>
          </Dialog>
        </section>
      )}

      {/* ── Agents ─────────────────────────────────────────────────────── */}
      {tab === 'agents' && (
        <section className="space-y-3">
          <div className="rounded-2xl border border-gray-200/80 bg-white p-4 text-xs leading-relaxed text-gray-600 shadow-sm">
            <p className="font-bold text-[#513012]">What is a Print Bridge agent?</p>
            <p className="mt-1">
              A small program you install once on the counter PC. It fetches tickets and sends them
              to the right printer — kitchen, counter or bar — even when nobody is looking at the
              screen. It only makes outgoing connections, so you do not have to open any port on
              your router. Prefer no install? Choose <strong>Browser print</strong> for a printer
              instead: the counter page prints it while the tab is open.
            </p>
            {API_BASE_URL && (
              <p className="mt-2">
                The installer asks for the <strong>API base URL</strong> — that is{' '}
                <code className="rounded bg-gray-100 px-1 py-0.5 text-[11px] text-[#513012]">
                  {API_BASE_URL}
                </code>
                , not this dashboard&apos;s address.
              </p>
            )}
          </div>

          {/*
            The installer itself. These files are built by `npm run release` in
            print_bridge/ and served by Nginx straight off the releases/ folder
            (`print-bridge-latest-<platform>-<arch>.zip`), which is why the URLs
            never change between releases.

            Each one carries its own Node runtime, so the counter PC needs
            nothing installed and nothing downloaded at install time. Pair the
            agent below first — the installer asks for the token it produces.
          */}
          {API_BASE_URL && (
            <div className="rounded-2xl border border-gray-200/80 bg-white p-4 text-xs leading-relaxed text-gray-600 shadow-sm">
              <p className="font-bold text-[#513012]">Download the installer</p>
              <p className="mt-1">
                Pick the machine you are installing on. Every download is the whole agent with
                its own Node runtime, so the PC needs nothing pre-installed — not even an
                internet connection while it installs.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  { label: 'Windows', file: 'print-bridge-latest-win32-x64.zip' },
                  { label: 'Linux (x64)', file: 'print-bridge-latest-linux-x64.zip' },
                  { label: 'Linux (ARM)', file: 'print-bridge-latest-linux-arm64.zip' },
                  { label: 'macOS (Apple silicon)', file: 'print-bridge-latest-darwin-arm64.zip' },
                  { label: 'macOS (Intel)', file: 'print-bridge-latest-darwin-x64.zip' },
                ].map((item) => (
                  <Button key={item.file} asChild variant="outline" className="text-xs">
                    <a href={`${API_BASE_URL}/releases/${item.file}`}>
                      <Download className="h-3.5 w-3.5" /> {item.label}
                    </a>
                  </Button>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-gray-500">
                Install it <strong>as the user who will print</strong>. A Windows service runs
                as LocalSystem, which has its own printer list and cannot see that user&apos;s
                printers — so a machine-wide install is the one way to break an otherwise
                working printer.
              </p>
            </div>
          )}

          {newToken && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
              <p className="text-sm font-bold text-emerald-900">
                Token for “{newToken.name}” — copy it now
              </p>
              <p className="mt-1 text-[11px] text-emerald-800">
                This is shown once and stored hashed on the server. Paste it into the agent&apos;s
                config file.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-3 py-2 text-[11px] text-emerald-900">
                  {newToken.token}
                </code>
                <Button
                  variant="outline"
                  className="text-xs"
                  onClick={() => {
                    navigator.clipboard?.writeText(newToken.token);
                    flash('Token copied.');
                  }}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
                <Button variant="outline" className="text-xs" onClick={() => setNewToken(null)}>
                  Done
                </Button>
              </div>

              {API_BASE_URL && (
                <div className="mt-3 border-t border-emerald-200 pt-3">
                  <p className="text-[11px] text-emerald-800">
                    The installer also asks for the <strong>API base URL</strong>. Use this exact
                    value — it is the API server, not this dashboard&apos;s address. No trailing
                    slash, and no <code>/api</code> at the end.
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-3 py-2 text-[11px] text-emerald-900">
                      {API_BASE_URL}
                    </code>
                    <Button
                      variant="outline"
                      className="text-xs"
                      onClick={() => {
                        navigator.clipboard?.writeText(API_BASE_URL);
                        flash('API base URL copied.');
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* The question asked on every release: how much of the fleet is on it. */}
          {(() => {
            const active = agents.filter((a) => a.is_active);
            const latest = active.find((a) => a.update?.latest_version)?.update?.latest_version;
            if (!latest) return null;
            const current = active.filter(
              (a) => a.update && a.update.latest_version === latest && !a.update.available,
            ).length;
            return (
              <p className="text-xs text-gray-500">
                {current} of {active.length} counter PC(s) on the latest version (v{latest}).
              </p>
            );
          })()}

          {agents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-500">
              No agent paired yet. You only need one if you want fully automatic printing with
              several printers on one PC.
            </div>
          ) : (
            agents.map((agent) => (
              <article
                key={agent.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-[#513012]">{agent.name}</h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        agent.is_online
                          ? 'bg-emerald-100 text-emerald-800'
                          : agent.is_active
                            ? 'bg-gray-100 text-gray-700'
                            : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {agent.is_active ? (agent.is_online ? 'Online' : 'Offline') : 'Revoked'}
                    </span>
                    {/* Whether this PC is on the latest Print Bridge release. The
                        facts come from the server's manifest plus the version the
                        machine reports, so the badge cannot disagree with what the
                        agent was actually offered. */}
                    {agent.is_active && agent.agent_version && agent.update?.latest_version && (
                      agent.update.paused ? (
                        <span
                          className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold text-gray-700"
                          title="Updates are switched off on the server (PRINT_BRIDGE_UPDATE_ENABLED=false)."
                        >
                          v{agent.agent_version} · updates paused
                        </span>
                      ) : agent.update.requires_reinstall ? (
                        <span
                          className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800"
                          title="This agent is older than the release's minimum and cannot update itself — run the installer once on that PC."
                        >
                          v{agent.agent_version} · needs reinstall
                        </span>
                      ) : agent.update.available ? (
                        <span
                          className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800"
                          title={`Update available: ${agent.update.latest_version}`}
                        >
                          v{agent.agent_version} · update to {agent.update.latest_version}
                        </span>
                      ) : (
                        <span
                          className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800"
                          title={`v${agent.agent_version} is the latest release.`}
                        >
                          v{agent.agent_version} · latest
                        </span>
                      )
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-gray-500">
                    {agent.printer_count} printer(s) · token {agent.token_prefix}…
                    {agent.hostname ? ` · ${agent.hostname}` : ''}
                    {agent.platform ? ` (${agent.platform})` : ''}
                    {agent.agent_version ? ` · v${agent.agent_version}` : ''}
                    {agent.seconds_since_seen != null
                      ? ` · last seen ${Math.round(agent.seconds_since_seen / 60)} min ago`
                      : ' · never seen'}
                  </p>
                  {agent.discovered_printers.length > 0 && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-gray-500">
                      <ScanLine className="h-3 w-3" />
                      found: {agent.discovered_printers.map((p) => p.name).filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {agent.is_active ? (
                    <>
                      <Button
                        variant="outline"
                        className="text-xs"
                        onClick={() => restartAgentNow(agent)}
                        disabled={busy}
                        title="Re-reads config.json on that PC, reconnects and re-checks every printer. Nothing is lost — its spool is replayed."
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Restart agent
                      </Button>
                      <Button
                        variant="outline"
                        className="text-xs"
                        onClick={() => checkAgentStatus(agent)}
                        disabled={busy}
                        title="Ask that machine to report what it sees right now."
                      >
                        <Activity className="h-3.5 w-3.5" /> Check status
                      </Button>
                      {/* The canary. Shown only when there is a version this PC
                          can actually install by itself. */}
                      {agent.update?.available
                        && !agent.update.requires_reinstall
                        && !agent.update.paused && (
                        <Button
                          variant="outline"
                          className="text-xs"
                          onClick={() => updateAgentNow(agent)}
                          disabled={busy}
                          title={`Downloads and applies v${agent.update.latest_version} on that PC, then restarts it. Do one machine first and watch it print before the rest follow.`}
                        >
                          <Download className="h-3.5 w-3.5" /> Update agent
                        </Button>
                      )}
                      <Button variant="outline" className="text-xs" onClick={() => rotate(agent)}>
                        <RotateCw className="h-3.5 w-3.5" /> New token
                      </Button>
                      <Button variant="outline" className="text-xs text-rose-700" onClick={() => revoke(agent)}>
                        Revoke
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="outline"
                      className="text-xs text-rose-700"
                      onClick={() => purge(agent)}
                      disabled={busy}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  )}
                </div>

                {agent.is_active && agent.pending_command && (
                  <p className="flex w-full items-center gap-1.5 text-[11px] font-semibold text-amber-700">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    {agent.pending_command === 'restart'
                      ? 'Restart requested — the machine picks it up on its next check-in (about 30 s if it is online).'
                      : agent.pending_command === 'update'
                        ? 'Update requested — the machine downloads it and restarts on its next check-in (about 30 s if it is online).'
                        : 'Status check requested — the machine picks it up on its next check-in.'}
                  </p>
                )}

                {/* A self-update in flight. The agent sends this until the new
                    version handshakes, so the card can promise the rollback. */}
                {agent.is_active
                  && agent.reported_status.update?.to
                  && agent.reported_status.update.state !== 'confirmed' && (
                  <p className="flex w-full items-center gap-1.5 text-[11px] font-semibold text-violet-700">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Updating to {agent.reported_status.update.to} — it rolls back to
                    {' '}{agent.reported_status.update.from || 'the previous version'} automatically if it does
                    not start.
                  </p>
                )}

                {/*
                  What the PC last said about itself. Shown always, not only after
                  pressing Check status: an old report that stops updating is the
                  most useful signal there is, so its age has to be visible.
                */}
                {agent.is_active && Object.keys(agent.reported_status ?? {}).length > 0 && (
                  <div className="w-full rounded-xl bg-gray-50 px-3 py-2">
                    <p className="text-[11px] font-semibold text-gray-500">
                      Report from that PC —{' '}
                      <span className={agent.status_is_fresh ? 'text-emerald-700' : 'text-amber-700'}>
                        {agent.status_is_fresh
                          ? `current (${agoLabel(agent.reported_status_at)})`
                          : `stale, nothing since ${agoLabel(agent.reported_status_at)}`}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-gray-600">
                      {[
                        `${agent.reported_status.spool_pending ?? 0} ticket(s) waiting on its disk`,
                        `${agent.reported_status.printers_configured ?? agent.printer_count} printer(s) configured`,
                        agent.reported_status.version ? `agent v${agent.reported_status.version}` : null,
                        agent.reported_status.uptime_seconds != null
                          ? `running ${uptimeLabel(agent.reported_status.uptime_seconds)}`
                          : null,
                        agent.reported_status.pid != null ? `pid ${agent.reported_status.pid}` : null,
                        agent.reported_status.log_level ? `log level ${agent.reported_status.log_level}` : null,
                        agent.reported_status.printing_enabled === false
                          ? 'automatic printing is OFF for this outlet'
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {agent.reported_status.log_file && (
                      <p
                        className="mt-1 truncate text-[11px] text-gray-500"
                        title={`Log on that PC: ${agent.reported_status.log_file}`}
                      >
                        log: {agent.reported_status.log_file}
                      </p>
                    )}
                  </div>
                )}
              </article>
            ))
          )}

        <Button
  className="text-sm bg-[#513012] hover:bg-[#3f250e] text-white dark:text-white dark:bg-[#8B5A2B] dark:hover:bg-[#7a4d24] disabled:opacity-50 disabled:text-white/70 disabled:hover:bg-[#513012] dark:disabled:hover:bg-[#8B5A2B]"
  onClick={addAgent}
  disabled={busy}
>
  + Pair a new agent
</Button>
        </section>
      )}

      {/* ── Rules ──────────────────────────────────────────────────────── */}
      {/* ── Item routing ───────────────────────────────────────────────── */}
      {tab === 'routing' && (
        <section className="space-y-3">
          {routing === null ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-500">
              Loading item routing…
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-gray-200/80 bg-white p-4 text-xs leading-relaxed text-gray-600 shadow-sm">
                <p className="font-bold text-[#513012]">Which printer gets which item</p>
                <p className="mt-1">
                  Each item prints on the station chosen here — a momo to the kitchen, a beer to
                  the bar, a water bottle nowhere. An item follows its category unless you override
                  it. Choose <strong>Do not print</strong> to never send an item to a kitchen
                  printer; bills still print at the billing counter.
                </p>
              </div>

              <div className="flex items-start justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-800">
                    Send unrouted items to the kitchen
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-gray-500">
                    If a station has no printer (for example no bar printer yet), its items are
                    not printed. Turn this on to print them on the kitchen ticket instead.
                  </p>
                </div>
                <Switch
                  checked={routing.fallback_unrouted_to_kitchen}
                  onCheckedChange={(checked) =>
                    applyRouting({ fallback_unrouted_to_kitchen: checked })
                  }
                  aria-label="Send unrouted items to the kitchen"
                />
              </div>

              {routing.categories.length === 0 && (
                <div className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-500">
                  No menu categories yet. Add menu items first, then set where they print.
                </div>
              )}

              {routing.categories.map((category) => {
                const open = expandedCategory === category.id;
                const categoryLabel =
                  routing.stations.find((station) => station.value === category.print_station)
                    ?.label ?? 'Kitchen';
                return (
                  <article
                    key={category.id}
                    className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#513012]">{category.name}</p>
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          {category.items.length} item
                          {category.items.length === 1 ? '' : 's'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={category.print_station}
                          disabled={routingBusy}
                          onChange={(e) =>
                            applyRouting({
                              categories: [
                                {
                                  id: category.id,
                                  print_station: e.target.value as RoutingStation,
                                },
                              ],
                            })
                          }
                          className="h-9 rounded-xl border border-gray-200 bg-white px-3 text-sm focus:border-[#513012] focus:outline-none"
                        >
                          {routing.stations.map((station) => (
                            <option key={station.value || 'default'} value={station.value}>
                              {station.value === '' ? 'Default (Kitchen)' : station.label}
                            </option>
                          ))}
                        </select>
                        {category.items.length > 0 && (
                          <Button
                            variant="outline"
                            className="text-xs"
                            onClick={() => setExpandedCategory(open ? null : category.id)}
                          >
                            {open ? 'Hide items' : 'Set items'}
                          </Button>
                        )}
                      </div>
                    </div>

                    {open && (
                      <div className="mt-3 space-y-2 border-t border-gray-100 pt-3">
                        {category.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm text-gray-800">{item.name}</p>
                              <p className="text-[11px] text-gray-400">
                                {item.print_station === ''
                                  ? `Follows category (${categoryLabel})`
                                  : item.print_station === 'none'
                                    ? 'Never prints automatically'
                                    : `Prints at ${
                                        routing.stations.find(
                                          (station) => station.value === item.print_station,
                                        )?.label ?? item.print_station
                                      }`}
                              </p>
                            </div>
                            <select
                              value={item.print_station}
                              disabled={routingBusy}
                              onChange={(e) =>
                                applyRouting({
                                  items: [
                                    {
                                      id: item.id,
                                      print_station: e.target.value as RoutingStation,
                                    },
                                  ],
                                })
                              }
                              className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-xs focus:border-[#513012] focus:outline-none"
                            >
                              <option value="">Use category default</option>
                              {routing.stations
                                .filter((station) => station.value !== '')
                                .map((station) => (
                                  <option key={station.value} value={station.value}>
                                    {station.label}
                                  </option>
                                ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </>
          )}
        </section>
      )}

      {tab === 'rules' && policy && (
        <section className="space-y-4">
          {/*
            The master switch, shown on its own rather than as the first row of
            the rule list. It governs the whole feature; every row below is one
            *event*. In a single flat list the first two rows read as the same
            setting, which is exactly what made this tab confusing.
          */}
          <div className="rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800">
                  Automatic printing for this outlet
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-gray-500">
                  Master switch. On, the printers you configured receive tickets by themselves. Off,
                  nothing prints automatically — this outlet behaves exactly as it did before, with
                  every ticket printed by hand from the order screen.
                </p>
              </div>
              <Switch
                checked={policy.printing_enabled}
                onCheckedChange={(checked) => savePolicy({ printing_enabled: checked })}
                aria-label="Automatic printing for this outlet"
              />
            </div>
            {!policy.printing_enabled && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] leading-relaxed text-amber-900">
                Automatic printing is off, so the rules below have no effect yet. Turn this on to use
                them — sending a ticket to the kitchen by hand works either way.
              </p>
            )}
          </div>

          <div className={policy.printing_enabled ? 'space-y-3' : 'space-y-3 opacity-60'}>
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
              Which tickets print by themselves
            </p>
            {EVENT_TOGGLES.map((toggle) => (
              <div
                key={toggle.key}
                className="flex items-start justify-between gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-800">{toggle.label}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-gray-500">{toggle.help}</p>
                </div>
                <Switch
                  checked={Boolean(policy[toggle.key])}
                  onCheckedChange={(checked) => savePolicy({ [toggle.key]: checked } as Partial<PrintPolicy>)}
                  disabled={!policy.printing_enabled}
                  aria-label={toggle.label}
                />
              </div>
            ))}
          </div>

          <div className="grid gap-4 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">Copies per kitchen ticket</Label>
              <Input
                type="number"
                min={1}
                max={3}
                value={String(policy.kot_copies)}
                onChange={(e) => savePolicy({ kot_copies: Number(e.target.value || 1) })}
                className="h-9 w-24"
              />
              <p className="text-[11px] text-gray-500">A printer can override this.</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">
                Drop tickets queued longer than (min)
              </Label>
              <Input
                type="number"
                min={0}
                max={240}
                value={String(policy.drop_kot_older_than_minutes)}
                onChange={(e) =>
                  savePolicy({ drop_kot_older_than_minutes: Number(e.target.value || 0) })
                }
                className="h-9 w-24"
              />
              <p className="text-[11px] text-gray-500">
                Stops a PC that was off overnight from printing yesterday&apos;s orders at opening.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-gray-700">
                Alert the counter after (min)
              </Label>
              <Input
                type="number"
                min={0}
                max={240}
                value={String(policy.agent_offline_alert_minutes)}
                onChange={(e) =>
                  savePolicy({ agent_offline_alert_minutes: Number(e.target.value || 0) })
                }
                className="h-9 w-24"
              />
              <p className="text-[11px] text-gray-500">
                If a ticket is still waiting after this long, the counter and owner are notified.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* ── Queue ──────────────────────────────────────────────────────── */}
      {tab === 'queue' && (
        <section className="space-y-3">
          {jobs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-500">
              Nothing pending — every kitchen ticket reached a printer.
            </div>
          ) : (
            jobs.map((job) => (
              <article
                key={job.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#513012]">
                    {job.kind_label}
                    {job.order_id ? ` · Order #${job.order_id}` : ''}
                  </p>
                  <p className="mt-1 text-[11px] text-gray-500">
                    → {job.printer_name} ({job.status_label})
                    {job.age_seconds != null ? ` · waiting ${Math.max(1, Math.round(job.age_seconds / 60))} min` : ''}
                    {job.attempts > 0 ? ` · ${job.attempts} attempt(s)` : ''}
                  </p>
                  {job.last_error ? (
                    <p className="mt-1 text-[11px] font-semibold text-rose-700">{job.last_error}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="text-xs" onClick={() => jobAction(job, 'retry')}>
                    Retry
                  </Button>
                  <Button variant="outline" className="text-xs" onClick={() => printJobHere(job)}>
                    Print here
                  </Button>
                  <Button variant="outline" className="text-xs text-rose-700" onClick={() => jobAction(job, 'cancel')}>
                    Drop
                  </Button>
                </div>
              </article>
            ))
          )}
        </section>
      )}

      {/* ── History ────────────────────────────────────────────────────── */}
      {tab === 'history' && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {JOB_STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value || 'all'}
                type="button"
                onClick={() => setHistoryStatus(filter.value)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  historyStatus === filter.value
                    ? 'bg-[#513012] text-white dark:bg-[#8B5A2B] dark:text-white'
                    : 'border border-gray-200 bg-white text-[#513012]/70 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-amber-300/80 dark:hover:bg-gray-700'
                }`}
              >
                {filter.label}
              </button>
            ))}
            <button
              type="button"
              onClick={loadHistory}
              disabled={historyLoading}
              className="ml-auto inline-flex items-center gap-1 text-[11px] font-bold text-[#513012]/70 hover:text-[#513012] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${historyLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          <p className="text-[11px] text-gray-500">
            Every ticket the system has handled, newest first. Printed, failed and cancelled
            rows are deleted automatically after 7 days; anything still queued or claimed stays.
          </p>

          {historyLoading && history.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading history…
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-500">
              Nothing here yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-gray-200/80 bg-white shadow-sm">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-gray-100 text-[11px] uppercase tracking-wide text-gray-400">
                  <tr>
                    <th className="px-4 py-2 font-bold">When</th>
                    <th className="px-4 py-2 font-bold">Ticket</th>
                    <th className="px-4 py-2 font-bold">Printer</th>
                    <th className="px-4 py-2 font-bold">Status</th>
                    <th className="px-4 py-2 font-bold">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((job) => (
                    <tr key={job.id} className="border-b border-gray-50 last:border-0">
                      <td className="whitespace-nowrap px-4 py-2 text-gray-500">
                        {whenLabel(job.created_on)}
                      </td>
                      <td className="px-4 py-2">
                        <span className="font-bold text-[#513012]">{job.kind_label}</span>
                        {job.order_id ? (
                          <span className="text-gray-500"> · Order #{job.order_id}</span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2 text-gray-600">{job.printer_name}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${jobStatusTone(
                            job.status,
                          )}`}
                        >
                          {job.status_label}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-gray-500">
                        {job.attempts > 0 ? `${job.attempts} attempt(s)` : ''}
                        {job.last_error ? (
                          <span className="ml-1 font-semibold text-rose-700">{job.last_error}</span>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* ── Preview ────────────────────────────────────────────────────── */}
      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setPreview(null)}
          role="presentation"
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-auto rounded-2xl bg-white p-4 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#513012]">
                Ticket preview · {preview.printer}
              </h2>
              <button type="button" className="text-xs font-bold text-gray-500" onClick={() => setPreview(null)}>
                Close
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-gray-50 p-3 text-[11px] leading-relaxed text-gray-800">
              {preview.ticket.text}
            </pre>
            <p className="mt-2 text-[11px] text-gray-500">
              This is what the printer will output ({preview.ticket.width}).
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
