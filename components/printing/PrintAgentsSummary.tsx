'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Download, Loader2, Printer as PrinterIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { fetchAgents, updateAgent, type PrintAgent } from '@/lib/printing';

/**
 * The state of the counter PCs, on the admin dashboard home.
 *
 * Printing status already had a chip in every workspace header, but nothing on
 * the dashboard said *which release* those machines were running — the question
 * asked on every publish. This surfaces the same facts the Printers page card
 * shows (version, behind / needs reinstall / paused) plus the canary update
 * button, so a release can be driven from the home page.
 *
 * Renders nothing when there is no active agent, so an outlet that never paired
 * one sees no empty card.
 */
const POLL_MS = 60000;

function badgeFor(agent: PrintAgent): { label: string; className: string; title: string } | null {
  const update = agent.update;
  if (!agent.agent_version || !update?.latest_version) return null;
  const version = `v${agent.agent_version}`;
  if (update.paused) {
    return {
      label: `${version} · updates paused`,
      className: 'bg-gray-100 text-gray-700',
      title: 'Updates are switched off on the server (PRINT_BRIDGE_UPDATE_ENABLED=false).',
    };
  }
  if (update.requires_reinstall) {
    return {
      label: `${version} · needs reinstall`,
      className: 'bg-amber-100 text-amber-800',
      title: "Older than the release's minimum — run the installer once on that PC.",
    };
  }
  if (update.available) {
    return {
      label: `${version} · update to ${update.latest_version}`,
      className: 'bg-violet-100 text-violet-800',
      title: `A newer release (${update.latest_version}) is available.`,
    };
  }
  return {
    label: `${version} · latest`,
    className: 'bg-emerald-100 text-emerald-800',
    title: `${version} is the latest release.`,
  };
}

export default function PrintAgentsSummary() {
  const [agents, setAgents] = useState<PrintAgent[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      setAgents(await fetchAgents());
    } catch {
      /* a role without access, or offline — the card just does not render */
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      load();
    }, POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load]);

  const active = agents.filter((agent) => agent.is_active);
  if (!loaded || active.length === 0) return null;

  const latest = active.find((agent) => agent.update?.latest_version)?.update?.latest_version;
  const currentCount = latest
    ? active.filter((a) => a.update && a.update.latest_version === latest && !a.update.available).length
    : 0;

  const runUpdate = async (agent: PrintAgent) => {
    setBusy(true);
    setError('');
    try {
      await updateAgent(agent.id);
      // Give the machine a beat to pick the command up before re-reading.
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request the update.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mb-6 shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pb-2 pt-4 sm:px-6 sm:pt-6">
        <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
          <PrinterIcon className="h-4 w-4 sm:h-5 sm:w-5 text-[#513012]" />
          Print Bridge agents
        </CardTitle>
        <Link
          href="/restaurant-admin/printers"
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#513012] hover:underline"
        >
          Open printers <ArrowRight className="h-3 w-3" />
        </Link>
      </CardHeader>

      <CardContent className="px-4 pb-4 sm:px-6 sm:pb-6">
        <p className="mb-3 text-[11px] font-semibold text-gray-500">
          {latest
            ? `${currentCount} of ${active.length} counter PC(s) on the latest version (v${latest}).`
            : `${active.length} counter PC(s) paired.`}
        </p>

        <div className="space-y-2">
          {active.map((agent) => {
            const badge = badgeFor(agent);
            const canUpdate =
              agent.update?.available && !agent.update.requires_reinstall && !agent.update.paused;
            return (
              <div
                key={agent.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#513012]/10 p-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-[#513012]">
                    <span
                      className={`inline-block h-2 w-2 rounded-full ${
                        agent.is_online ? 'bg-emerald-500' : 'bg-gray-300'
                      }`}
                      title={agent.is_online ? 'Online' : 'Offline'}
                    />
                    {agent.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    {agent.printer_count} printer(s)
                    {agent.hostname ? ` · ${agent.hostname}` : ''}
                    {agent.pending_command === 'update' ? ' · update requested' : ''}
                    {agent.reported_status.update?.to &&
                    agent.reported_status.update.state !== 'confirmed'
                      ? ` · updating to ${agent.reported_status.update.to}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {badge && (
                    <span
                      title={badge.title}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  )}
                  {canUpdate && (
                    <Button
                      variant="outline"
                      className="text-xs"
                      onClick={() => runUpdate(agent)}
                      disabled={busy}
                      title={`Downloads and applies v${agent.update?.latest_version} on that PC, then restarts it. Do one machine first and watch it print.`}
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}{' '}
                      Update
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <p className="mt-3 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
