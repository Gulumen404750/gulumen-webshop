'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'

type CryptoSummary = {
  paidCount: number
  totalPaidHuf: number
  byAsset: Record<string, { count: number; totalHuf: number }>
  treasuryMode: string
  btcEnabled: boolean
  coingateConfigured: boolean
}

type CryptoPaymentRow = {
  id: string
  orderId: string
  status: string
  payCurrency: string
  payAmount: string | null
  receiveCurrency: string
  priceAmountHuf: number
  txHash: string | null
  createdAt: string
  updatedAt: string
}

type LedgerRow = {
  id: number
  orderId: string
  salePriceHuf: number
  asset: string
  cryptoAmount: string
  rateHufPerUnit: string
  rateSource: string
  txHash: string | null
  forwardStatus: string
  forwardTxHash: string | null
  ts: string
  note: string | null
}

type RateLogRow = {
  id: string
  asset: string
  fiatCurrency: string
  rate: string
  source: string
  orderId: string | null
  capturedAt: string
}

type Tab = 'payments' | 'ledger' | 'rates'

const STATUS_LABELS: Record<string, string> = {
  paid: 'Fizetve',
  pending: 'Függőben',
  confirming: 'Megerősítés alatt',
  expired: 'Lejárt',
  invalid: 'Érvénytelen',
  canceled: 'Törölve',
  cancelled: 'Törölve',
  refunded: 'Visszatérítve',
  partially_paid: 'Részben fizetve',
  failed: 'Sikertelen',
}

function statusLabel(raw: string): string {
  const key = raw.trim().toLowerCase()
  return STATUS_LABELS[key] ?? raw
}

function statusBadgeClass(raw: string): string {
  const key = raw.trim().toLowerCase()
  if (key === 'paid') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  if (key === 'pending' || key === 'confirming' || key === 'partially_paid') {
    return 'bg-amber-500/20 text-amber-200 border-amber-500/40'
  }
  if (key === 'expired' || key === 'invalid' || key === 'failed' || key === 'canceled' || key === 'cancelled') {
    return 'bg-red-500/20 text-red-300 border-red-500/40'
  }
  return 'bg-white/10 text-gray-300 border-[var(--border)]'
}

function formatHuf(n: number): string {
  return `${new Intl.NumberFormat('hu-HU').format(n)} Ft`
}

function formatTs(iso: string): string {
  return new Date(iso).toLocaleString('hu-HU')
}

function treasuryModeLabel(mode: string): string {
  if (mode === 'DO_NOT_CONVERT') return 'Kriptóban tartás (DO_NOT_CONVERT)'
  return mode
}

export default function AdminKriptoDashboardPage() {
  const [tab, setTab] = useState<Tab>('payments')
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<CryptoSummary | null>(null)
  const [payments, setPayments] = useState<CryptoPaymentRow[]>([])
  const [ledgerEntries, setLedgerEntries] = useState<LedgerRow[]>([])
  const [rateLogs, setRateLogs] = useState<RateLogRow[]>([])

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetch('/api/admin/crypto')
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error || 'Betöltés sikertelen')
        }
        return res.json()
      })
      .then((data) => {
        setSummary(data.summary ?? null)
        setPayments(data.payments ?? [])
        setLedgerEntries(data.ledgerEntries ?? [])
        setRateLogs(data.rateLogs ?? [])
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Betöltés sikertelen')
      })
      .finally(() => setLoading(false))
  }, [])

  const assetBreakdown = useMemo(() => {
    if (!summary?.byAsset) return []
    return Object.entries(summary.byAsset).sort((a, b) => b[1].totalHuf - a[1].totalHuf)
  }, [summary])

  const isEmpty =
    !loading &&
    !error &&
    payments.length === 0 &&
    ledgerEntries.length === 0 &&
    rateLogs.length === 0

  const handleLedgerCsv = async () => {
    setExporting(true)
    try {
      const res = await fetch('/api/admin/crypto?format=csv')
      if (!res.ok) throw new Error('CSV export sikertelen')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `kripto-fokonyv-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'CSV export sikertelen')
    } finally {
      setExporting(false)
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'payments', label: 'Kriptó fizetések' },
    { id: 'ledger', label: 'Bevételi főkönyv' },
    { id: 'rates', label: 'Árfolyam-napló' },
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-heading font-bold">Kriptó treasury</h1>
        {tab === 'ledger' && (
          <button
            type="button"
            disabled={exporting || ledgerEntries.length === 0}
            onClick={() => void handleLedgerCsv()}
            className="rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-sm font-medium hover:bg-[var(--border)]/30 disabled:opacity-50"
          >
            {exporting ? 'Export…' : 'Főkönyv CSV letöltése'}
          </button>
        )}
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-1">Fizetett kriptó rendelések</h2>
          <p className="text-2xl font-semibold">{summary?.paidCount ?? (loading ? '…' : 0)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-1">Összesített HUF (fizetve)</h2>
          <p className="text-2xl font-semibold">
            {summary ? formatHuf(summary.totalPaidHuf) : loading ? '…' : formatHuf(0)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-1">Treasury mód</h2>
          <p className="text-sm font-semibold leading-snug">
            {summary ? treasuryModeLabel(summary.treasuryMode) : loading ? '…' : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-1">BTC fizetés</h2>
          <p className="text-sm font-semibold">
            {summary
              ? summary.btcEnabled
                ? 'Engedélyezve'
                : 'Kikapcsolva (COINGATE_ENABLE_BTC)'
              : loading
                ? '…'
                : '—'}
          </p>
          <p className="text-xs text-muted mt-1">
            CoinGate: {summary?.coingateConfigured ? 'konfigurálva' : 'nincs token'}
          </p>
        </div>
      </section>

      {assetBreakdown.length > 0 && (
        <section className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-2">Eszközönkénti bontás (fizetve)</h2>
          <ul className="flex flex-wrap gap-3 text-sm">
            {assetBreakdown.map(([asset, stats]) => (
              <li key={asset} className="rounded-lg border border-[var(--border)] px-3 py-1.5">
                <span className="font-mono font-medium">{asset}</span>
                <span className="text-muted mx-2">·</span>
                <span>{stats.count} db</span>
                <span className="text-muted mx-2">·</span>
                <span>{formatHuf(stats.totalHuf)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === t.id
                ? 'bg-accent/20 text-accent'
                : 'text-muted hover:bg-[var(--border)]/30 hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && <p className="text-muted text-sm">Adatok betöltése…</p>}
      {error && (
        <p className="text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      {isEmpty && (
        <section className="rounded-xl border border-dashed border-[var(--border)] bg-background/50 p-8 text-center text-sm text-muted">
          <p className="font-medium text-foreground mb-1">Még nincs kriptó tranzakció</p>
          <p>
            Amint egy vásárló CoinGate-tel fizet, itt megjelennek a fizetések, a bevételi főkönyv
            sorok és az árfolyam-pillanatképek.
          </p>
        </section>
      )}

      {!loading && !error && tab === 'payments' && payments.length > 0 && (
        <section className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full text-sm">
            <thead className="bg-[#0f1419] text-left text-gray-300">
              <tr>
                <th className="px-3 py-2 font-medium">Státusz</th>
                <th className="px-3 py-2 font-medium">Rendelés</th>
                <th className="px-3 py-2 font-medium">Eszköz</th>
                <th className="px-3 py-2 font-medium">Összeg</th>
                <th className="px-3 py-2 font-medium">Fogadás</th>
                <th className="px-3 py-2 font-medium">TX hash</th>
                <th className="px-3 py-2 font-medium">Időpont</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-t border-[var(--border)]">
                  <td className="px-3 py-2">
                    <span
                      className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(p.status)}`}
                    >
                      {statusLabel(p.status)}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <Link
                      href={`/admin/dashboard/orders/${encodeURIComponent(p.orderId)}`}
                      className="font-mono text-accent hover:underline"
                    >
                      {p.orderId}
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-mono">{p.payCurrency}</td>
                  <td className="px-3 py-2">
                    {p.payAmount != null ? (
                      <span>
                        {p.payAmount} {p.payCurrency}
                        <span className="block text-xs text-muted">{formatHuf(p.priceAmountHuf)}</span>
                      </span>
                    ) : (
                      formatHuf(p.priceAmountHuf)
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{p.receiveCurrency}</td>
                  <td className="px-3 py-2 font-mono text-xs text-muted max-w-[12rem] truncate" title={p.txHash ?? ''}>
                    {p.txHash ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-muted whitespace-nowrap">{formatTs(p.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {!loading && !error && tab === 'ledger' && ledgerEntries.length > 0 && (
        <section className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full text-sm">
            <thead className="bg-[#0f1419] text-left text-gray-300">
              <tr>
                <th className="px-3 py-2 font-medium">Időbélyeg</th>
                <th className="px-3 py-2 font-medium">Rendelés</th>
                <th className="px-3 py-2 font-medium">Eladási ár (HUF)</th>
                <th className="px-3 py-2 font-medium">Eszköz / mennyiség</th>
                <th className="px-3 py-2 font-medium">Árfolyam</th>
                <th className="px-3 py-2 font-medium">Forrás</th>
                <th className="px-3 py-2 font-medium">TX hash</th>
                <th className="px-3 py-2 font-medium">Továbbítás</th>
              </tr>
            </thead>
            <tbody>
              {ledgerEntries.map((e) => (
                <tr key={e.id} className="border-t border-[var(--border)]">
                  <td className="px-3 py-2 text-muted whitespace-nowrap">{formatTs(e.ts)}</td>
                  <td className="px-3 py-2 font-mono text-xs">{e.orderId}</td>
                  <td className="px-3 py-2">{formatHuf(e.salePriceHuf)}</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {e.cryptoAmount} {e.asset}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{e.rateHufPerUnit}</td>
                  <td className="px-3 py-2 text-xs">{e.rateSource}</td>
                  <td className="px-3 py-2 font-mono text-xs text-muted max-w-[10rem] truncate" title={e.txHash ?? ''}>
                    {e.txHash ?? '—'}
                  </td>
                  <td className="px-3 py-2 text-xs">
                    {e.forwardStatus}
                    {e.forwardTxHash ? (
                      <span className="block font-mono text-muted truncate max-w-[8rem]" title={e.forwardTxHash}>
                        {e.forwardTxHash}
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {!loading && !error && tab === 'rates' && rateLogs.length > 0 && (
        <section className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full text-sm">
            <thead className="bg-[#0f1419] text-left text-gray-300">
              <tr>
                <th className="px-3 py-2 font-medium">Időpont</th>
                <th className="px-3 py-2 font-medium">Eszköz</th>
                <th className="px-3 py-2 font-medium">Árfolyam</th>
                <th className="px-3 py-2 font-medium">Forrás</th>
                <th className="px-3 py-2 font-medium">Rendelés</th>
              </tr>
            </thead>
            <tbody>
              {rateLogs.map((r) => (
                <tr key={r.id} className="border-t border-[var(--border)]">
                  <td className="px-3 py-2 text-muted whitespace-nowrap">{formatTs(r.capturedAt)}</td>
                  <td className="px-3 py-2 font-mono">{r.asset}</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {r.rate} {r.fiatCurrency}/egység
                  </td>
                  <td className="px-3 py-2 text-xs">{r.source}</td>
                  <td className="px-3 py-2 font-mono text-xs">{r.orderId ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}