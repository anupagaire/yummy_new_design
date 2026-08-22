'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, RefreshCw, ExternalLink, Copy, CheckCircle2 } from 'lucide-react'
import { toSlug } from '@/lib/restaurant'

const API = process.env.NEXT_PUBLIC_API_URL ?? ''
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://yummynepal.com').replace(/\/+$/, '')

interface DnsStatus {
  custom_domain: string
  dns_ok: boolean
  detail: string
  checked_at: string
  restaurant_name: string
}

/**
 * Warns when a verified custom domain stops resolving in DNS.
 *
 * If the owner's DNS/CNAME record is broken, visitors can't reach their
 * enterprise site at all — this banner tells them to share the
 * always-working main-domain page until DNS is fixed. Renders nothing
 * when the domain is healthy (or no domain is connected).
 */
export default function DnsHealthWarning({ customDomain, onStatusChange }: { customDomain: string | null; onStatusChange?: (ok: boolean | null) => void }) {
  const [status, setStatus] = useState<DnsStatus | null>(null)
  const [checking, setChecking] = useState(false)
  const [copied, setCopied] = useState(false)

  const check = async (refresh: boolean) => {
    if (!customDomain) return
    setChecking(true)
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') ?? '' : ''
      const res = await fetch(
        `${API}/api/v1/restaurant/custom-domain/dns-check/${refresh ? '?refresh=1' : ''}`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (res.ok) {
        const d = await res.json()
        setStatus(d)
        onStatusChange?.(d.dns_ok)
      }
    } catch {
      // Best-effort — never block the admin page on a DNS check.
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    check(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customDomain])

  // If DNS is healthy, notify parent (via effect to avoid setState-during-render)
  useEffect(() => {
    if (status?.dns_ok) onStatusChange?.(true);
  }, [status?.dns_ok]);

  if (!customDomain || !status || status.custom_domain !== customDomain) return null
  if (status.dns_ok) return null

  const fallbackPath = `/restaurants/${toSlug(status.restaurant_name)}`
  const fallbackUrl = `${SITE_URL}${fallbackPath}`

  const copyFallback = async () => {
    try {
      await navigator.clipboard.writeText(fallbackUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore clipboard failures
    }
  }

  return (
    <div className="rounded-2xl border border-red-200 bg-red-50 p-4 space-y-2.5">
      <div className="flex items-start gap-2 text-red-700">
        <AlertCircle size={16} className="shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-sm">Your domain is not resolving</p>
          <p className="text-xs mt-0.5">
            <span className="font-mono">{status.custom_domain}</span> can&apos;t be reached right now
            {status.detail ? ` — ${status.detail}` : ''}. Visitors will see a DNS error instead of your website.
          </p>
        </div>
      </div>

      <p className="text-xs text-red-600">
        Fix the DNS/CNAME record to bring your domain back. Until then, share your always-working page on Yummynepal:
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={fallbackPath}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-700 hover:underline break-all"
        >
          {fallbackUrl} <ExternalLink size={12} className="shrink-0" />
        </a>
        <button
          onClick={copyFallback}
          className="inline-flex items-center gap-1 text-xs font-medium border border-red-200 bg-white text-red-600 px-2.5 py-1 rounded-lg hover:bg-red-100 transition-colors"
        >
          {copied ? <CheckCircle2 size={12} /> : <Copy size={12} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          onClick={() => check(true)}
          disabled={checking}
          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
        >
          <RefreshCw size={12} className={checking ? 'animate-spin' : ''} />
          {checking ? 'Checking...' : 'Check again'}
        </button>
      </div>
    </div>
  )
}
