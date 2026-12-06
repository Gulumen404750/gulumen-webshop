'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'

type SaleResultsPhase = 'running' | 'closed'

type ProductMetrics = {
  productId: string
  name: string
  sku: string | null
  saleUnits: number | null
  saleRevenueHuf: number | null
  baselineUnits: number | null
  unitDelta: number | null
  warnings: string[]
}

type SaleCampaign = {
  saleKey: string
  saleStartAt: string | null
  saleEndAt: string | null
  windowLabel: string
  baselineLabel: string
  dataQuality: 'ok' | 'limited'
  warnings: string[]
  summary: {
    saleUnits: number | null
    saleRevenueHuf: number | null
    baselineUnits: number | null
    unitDelta: number | null
  }
  products: ProductMetrics[]
}

function fmtNum(n: number | null): string {
  if (n === null) return '—'
  return n.toLocaleString('hu-HU')
}

function fmtHuf(n: number | null): string {
  if (n === null) return '—'
  return `${n.toLocaleString('hu-HU')} Ft`
}

function fmtDelta(n: number | null): string {
  if (n === null) return '—'
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toLocaleString('hu-HU')}`
}

export default function AdminSaleResultsPage() {
  const [phase, setPhase] = useState<SaleResultsPhase>('running')
  const [sales, setSales] = useState<SaleCampaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    fetch(`/api/admin/products/sale-results?phase=${phase}`, { credentials: 'include' })
      .then((r) => {
        if (r.status === 401) {
          setError('Nincs jogosultság. Jelentkezz be az adminban.')
          return null
        }
        return r.json()
      })
      .then((data) => {
        if (!data) return
        if (data.error) {
          setError(data.error)
          setSales([])
          return
        }
        setSales(data.sales ?? [])
      })
      .catch(() => setError('Hálózati hiba.'))
      .finally(() => setLoading(false))
  }, [phase])

  useEffect(() => {
    load()
  }, [load])

  const toggle = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/admin/dashboard/products" className="text-muted hover:text-foreground text-sm">
          ← Termékek
        </Link>
        <h1 className="text-2xl font-heading font-bold text-foreground">Akciók eredményei</h1>
      </div>

      <p className="text-sm text-muted max-w-3xl">
        Rendelési tételekből számolva (vásárláskori ár). Kifizetett rendelések; e2e teszt és ki nem fizetett
        rendelések nélkül. Visszatérítés arányosan a termék bevételéből és darabszámból. Ha az adat hiányos,
        „—” jelenik meg, nem nulla.
      </p>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'running' as const, label: 'Futó akciók' },
            { id: 'closed' as const, label: 'Lezárt akciók' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPhase(tab.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              phase === tab.id
                ? 'bg-accent text-white'
                : 'bg-[var(--border)] text-foreground hover:opacity-80'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-amber-800 dark:text-amber-300 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-muted">Betöltés…</p>
      ) : sales.length === 0 ? (
        <p className="text-muted">Nincs megjeleníthető akció ebben a kategóriában.</p>
      ) : (
        <div className="space-y-4">
          {sales.map((sale) => {
            const open = expanded.has(sale.saleKey)
            return (
              <div
                key={sale.saleKey}
                className="rounded-xl border border-[var(--border)] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggle(sale.saleKey)}
                  className="w-full text-left px-4 py-3 bg-[var(--border)]/20 hover:bg-[var(--border)]/30 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-medium text-foreground">Akció ablak (Budapest)</p>
                    <p className="text-sm text-muted">{sale.windowLabel}</p>
                    <p className="text-xs text-muted mt-1">Összehasonlítás: {sale.baselineLabel}</p>
                  </div>
                  <div className="text-sm tabular-nums text-right">
                    <p>
                      Akciós db: <strong>{fmtNum(sale.summary.saleUnits)}</strong> · Bevétel:{' '}
                      <strong>{fmtHuf(sale.summary.saleRevenueHuf)}</strong>
                    </p>
                    <p className="text-muted">
                      Előtte db: {fmtNum(sale.summary.baselineUnits)} · Δ db:{' '}
                      <strong>{fmtDelta(sale.summary.unitDelta)}</strong>
                    </p>
                  </div>
                </button>

                {sale.warnings.length > 0 && (
                  <div className="px-4 py-2 text-xs text-amber-700 dark:text-amber-400 border-t border-[var(--border)] bg-amber-500/5">
                    {sale.warnings.join(' ')}
                  </div>
                )}

                {open && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-t border-b border-[var(--border)] bg-[var(--border)]/10">
                        <tr>
                          <th className="p-3 font-medium">Termék</th>
                          <th className="p-3 font-medium">Akciós db</th>
                          <th className="p-3 font-medium">Bevétel (nettó)</th>
                          <th className="p-3 font-medium">Előtte db</th>
                          <th className="p-3 font-medium">Δ db</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sale.products.map((p) => (
                          <tr key={p.productId} className="border-b border-[var(--border)]">
                            <td className="p-3">
                              <span className="font-medium">{p.name}</span>
                              {p.sku && (
                                <span className="block text-xs text-muted font-mono">{p.sku}</span>
                              )}
                              {p.warnings.length > 0 && (
                                <span className="block text-xs text-amber-600 mt-1">{p.warnings[0]}</span>
                              )}
                            </td>
                            <td className="p-3 tabular-nums">{fmtNum(p.saleUnits)}</td>
                            <td className="p-3 tabular-nums">{fmtHuf(p.saleRevenueHuf)}</td>
                            <td className="p-3 tabular-nums">{fmtNum(p.baselineUnits)}</td>
                            <td className="p-3 tabular-nums">{fmtDelta(p.unitDelta)}</td>
                          </tr>
                        ))}
                        <tr className="bg-[var(--border)]/10 font-medium">
                          <td className="p-3">Összesen</td>
                          <td className="p-3 tabular-nums">{fmtNum(sale.summary.saleUnits)}</td>
                          <td className="p-3 tabular-nums">{fmtHuf(sale.summary.saleRevenueHuf)}</td>
                          <td className="p-3 tabular-nums">{fmtNum(sale.summary.baselineUnits)}</td>
                          <td className="p-3 tabular-nums">{fmtDelta(sale.summary.unitDelta)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}