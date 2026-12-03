'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatDurationHu, formatElapsedHu, formatRemainingPrintHu } from '@/lib/print-queue/format'

type QueueItem = {
  id: string
  orderId: string
  productName: string
  category: string
  material: string
  color: string | null
  quantity: number
  status: string
  assignedPrinter: string | null
  assignedBot: string | null
  estimatedPrintMinutes: number
  orderedAt: string
  startedAt: string | null
  completedAt: string | null
  elapsedSinceOrderMinutes: number
  isDelayed: boolean
}

type QueueGroup = {
  category: string
  material: string
  items: QueueItem[]
}

type Summary = {
  total: number
  queued: number
  assigned: number
  printing: number
  done: number
  failed: number
  delayed: number
}

const STATUS_LABELS: Record<string, string> = {
  queued: 'Várakozik',
  assigned: 'Kiosztva',
  printing: 'Nyomtatás alatt',
  done: 'Kész',
  failed: 'Sikertelen',
}

const STATUS_FILTERS: { id: string; label: string }[] = [
  { id: '', label: 'Összes' },
  { id: 'queued', label: 'Várakozók' },
  { id: 'assigned', label: 'Kiosztva' },
  { id: 'printing', label: 'Futók' },
  { id: 'done', label: 'Kész' },
  { id: 'failed', label: 'Sikertelen' },
]

const PRINTERS = ['P1S-1', 'P1S-2'] as const

function statusBadgeClass(status: string): string {
  if (status === 'done') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  if (status === 'printing') return 'bg-sky-500/20 text-sky-200 border-sky-500/40'
  if (status === 'assigned') return 'bg-violet-500/20 text-violet-200 border-violet-500/40'
  if (status === 'failed') return 'bg-red-500/20 text-red-300 border-red-500/40'
  if (status === 'queued') return 'bg-amber-500/20 text-amber-200 border-amber-500/40'
  return 'bg-white/10 text-gray-300 border-[var(--border)]'
}

function formatOrderedAt(iso: string): string {
  return new Date(iso).toLocaleString('hu-HU')
}

export default function AdminNyomtatasDashboardPage() {
  const [statusFilter, setStatusFilter] = useState('')
  const [groups, setGroups] = useState<QueueGroup[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [delayThresholdMinutes, setDelayThresholdMinutes] = useState(60)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [patchingId, setPatchingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const q = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''
    const res = await fetch(`/api/admin/print-queue${q}`, { credentials: 'include' })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data.error || 'A nyomtatási sor betöltése sikertelen')
    }
    const data = await res.json()
    setGroups(Array.isArray(data.groups) ? data.groups : [])
    setSummary(data.summary ?? null)
    if (typeof data.delayThresholdMinutes === 'number') {
      setDelayThresholdMinutes(data.delayThresholdMinutes)
    }
  }, [statusFilter])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    void load()
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Ismeretlen hiba')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [load])

  useEffect(() => {
    const refresh = setInterval(() => {
      void load().catch(() => {})
    }, 15_000)
    return () => clearInterval(refresh)
  }, [load])

  useEffect(() => {
    const tick = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [])

  const flatCount = useMemo(
    () => groups.reduce((n, g) => n + g.items.length, 0),
    [groups]
  )

  async function patchItem(id: string, body: Record<string, unknown>) {
    setPatchingId(id)
    try {
      const res = await fetch(`/api/admin/print-queue/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        alert(data.error || 'Módosítás sikertelen')
        return
      }
      await load()
    } catch {
      alert('Módosítás sikertelen')
    } finally {
      setPatchingId(null)
    }
  }

  function renderTimers(item: QueueItem) {
    const orderedMs = new Date(item.orderedAt).getTime()
    const elapsed = formatElapsedHu(orderedMs, nowMs)
    const estimatedLabel = formatDurationHu(item.estimatedPrintMinutes)

    if (item.status === 'printing' && item.startedAt) {
      const startedMs = new Date(item.startedAt).getTime()
      const rem = formatRemainingPrintHu(startedMs, item.estimatedPrintMinutes, nowMs)
      return (
        <div className="space-y-1 text-xs">
          <p>
            <span className="text-muted">Megrendelve:</span> {formatOrderedAt(item.orderedAt)}
          </p>
          <p>
            <span className="text-muted">Eltelt:</span> {elapsed}
          </p>
          <p>
            <span className="text-muted">Becsült nyomtatás:</span> {estimatedLabel}
          </p>
          <p className={rem.overdue ? 'text-red-300 font-medium' : 'text-sky-200'}>
            {rem.label}
          </p>
        </div>
      )
    }

    const waitMin = Math.floor((nowMs - orderedMs) / 60_000)
    const urgent =
      (item.status === 'queued' || item.status === 'assigned') &&
      waitMin >= delayThresholdMinutes

    return (
      <div className="space-y-1 text-xs">
        <p>
          <span className="text-muted">Megrendelve:</span> {formatOrderedAt(item.orderedAt)}
        </p>
        <p>
          <span className="text-muted">Eltelt:</span> {elapsed}
        </p>
        <p>
          <span className="text-muted">Becsült nyomtatás:</span> {estimatedLabel}
        </p>
        {(item.status === 'queued' || item.status === 'assigned') && (
          <p className={urgent ? 'text-amber-300 font-medium' : 'text-muted'}>
            {urgent
              ? `Figyelem: több mint ${formatDurationHu(delayThresholdMinutes)} óta vár – még nem fut a nyomtatás`
              : 'Várakozás a nyomtatás indítására'}
          </p>
        )}
        {item.isDelayed && item.status === 'queued' && (
          <p className="text-red-300 font-medium">Késésben a sorban</p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6 p-4 md:p-6 max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-heading font-bold">Nyomtatási sor</h1>
        <p className="text-sm text-muted">Élő frissítés: {new Date(nowMs).toLocaleTimeString('hu-HU')}</p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-1">Összes feladat</h2>
          <p className="text-2xl font-semibold">{summary?.total ?? (loading ? '…' : flatCount)}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-1">Várakozók / futók</h2>
          <p className="text-2xl font-semibold">
            {summary
              ? `${summary.queued + summary.assigned} / ${summary.printing}`
              : loading
                ? '…'
                : '0 / 0'}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-1">Késésben</h2>
          <p className="text-2xl font-semibold text-amber-300">
            {summary?.delayed ?? (loading ? '…' : 0)}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-background p-4">
          <h2 className="text-sm font-medium text-muted mb-1">Kész / sikertelen</h2>
          <p className="text-2xl font-semibold">
            {summary ? `${summary.done} / ${summary.failed}` : loading ? '…' : '0 / 0'}
          </p>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.id || 'all'}
            type="button"
            onClick={() => setStatusFilter(f.id)}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              statusFilter === f.id
                ? 'bg-accent/20 text-accent'
                : 'text-muted hover:bg-[var(--border)]/30 hover:text-foreground'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      {loading && groups.length === 0 && !error && (
        <p className="text-sm text-muted">Betöltés…</p>
      )}

      {!loading && groups.length === 0 && !error && (
        <p className="text-sm text-muted">Nincs megjeleníthető feladat ezzel a szűrővel.</p>
      )}

      <div className="space-y-6">
        {groups.map((group) => (
          <section
            key={`${group.category}:${group.material}`}
            className="rounded-xl border border-[var(--border)] bg-background overflow-hidden"
          >
            <header className="border-b border-[var(--border)] px-4 py-3 flex flex-wrap gap-2 items-center justify-between">
              <div>
                <h2 className="font-semibold">{group.category}</h2>
                <p className="text-sm text-muted">
                  Anyag: <span className="font-mono text-foreground">{group.material}</span>
                  <span className="mx-2">·</span>
                  {group.items.length} feladat
                </p>
              </div>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-left text-muted">
                    <th className="px-4 py-2 font-medium">Termék</th>
                    <th className="px-4 py-2 font-medium">Rendelés</th>
                    <th className="px-4 py-2 font-medium">Darab</th>
                    <th className="px-4 py-2 font-medium">Státusz</th>
                    <th className="px-4 py-2 font-medium min-w-[200px]">Időzítés</th>
                    <th className="px-4 py-2 font-medium">Nyomtató</th>
                    <th className="px-4 py-2 font-medium">Műveletek</th>
                  </tr>
                </thead>
                <tbody>
                  {group.items.map((item) => {
                    const busy = patchingId === item.id
                    return (
                      <tr key={item.id} className="border-b border-[var(--border)]/60 align-top">
                        <td className="px-4 py-3">
                          <p className="font-medium">{item.productName}</p>
                          {item.color && (
                            <p className="text-xs text-muted">Szín: {item.color}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/admin/dashboard/orders/${encodeURIComponent(item.orderId)}`}
                            className="text-accent hover:underline font-mono text-xs"
                          >
                            {item.orderId}
                          </Link>
                        </td>
                        <td className="px-4 py-3">{item.quantity}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(item.status)}`}
                          >
                            {STATUS_LABELS[item.status] ?? item.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">{renderTimers(item)}</td>
                        <td className="px-4 py-3">
                          <p className="font-mono text-xs">{item.assignedPrinter ?? '—'}</p>
                          {item.assignedBot && (
                            <p className="text-xs text-muted">{item.assignedBot}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-2 min-w-[160px]">
                            <div className="flex flex-wrap gap-1">
                              {PRINTERS.map((printer) => (
                                <button
                                  key={printer}
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void patchItem(item.id, {
                                      assignedPrinter: printer,
                                      assignedBot: '3D nyomtatók',
                                      status:
                                        item.status === 'queued' ? 'assigned' : item.status,
                                    })
                                  }
                                  className="rounded border border-[var(--border)] px-2 py-1 text-xs hover:bg-[var(--border)]/30 disabled:opacity-50"
                                >
                                  {printer}
                                </button>
                              ))}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {item.status !== 'printing' && item.status !== 'done' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void patchItem(item.id, { status: 'printing' })}
                                  className="rounded bg-sky-600/80 px-2 py-1 text-xs text-white hover:bg-sky-600 disabled:opacity-50"
                                >
                                  Indítás
                                </button>
                              )}
                              {item.status === 'printing' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void patchItem(item.id, { status: 'done' })}
                                  className="rounded bg-emerald-600/80 px-2 py-1 text-xs text-white hover:bg-emerald-600 disabled:opacity-50"
                                >
                                  Kész
                                </button>
                              )}
                              {item.status !== 'done' && item.status !== 'failed' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void patchItem(item.id, { status: 'failed' })}
                                  className="rounded border border-red-500/50 px-2 py-1 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                                >
                                  Sikertelen
                                </button>
                              )}
                              {item.status !== 'queued' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void patchItem(item.id, { status: 'queued' })}
                                  className="rounded border border-[var(--border)] px-2 py-1 text-xs hover:bg-[var(--border)]/30 disabled:opacity-50"
                                >
                                  Vissza a sorba
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}