'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { orderMargin, cryptoPnl } from '@/lib/crypto-treasury/cost-calculator'
import { DEFAULT_CRYPTO_TREASURY_SETTINGS } from '@/lib/crypto-treasury/constants'
import type { OrderCostInput, TreasuryLedgerEntry, TreasuryRateLog } from '@/lib/crypto-treasury/types'

const STORAGE_KEY = 'gulumen-admin-crypto-order-costs-v1'

function loadCosts(): Record<string, OrderCostInput> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as Record<string, OrderCostInput>
  } catch {
    return {}
  }
}

function formatHuf(n: number): string {
  return `${new Intl.NumberFormat('hu-HU').format(n)} Ft`
}

export function KriptoCostSection({
  ledgerEntries,
  rateLogs,
}: {
  ledgerEntries: TreasuryLedgerEntry[]
  rateLogs: TreasuryRateLog[]
}) {
  const orderIds = useMemo(
    () => [...new Set(ledgerEntries.map((e) => e.orderId))].sort(),
    [ledgerEntries]
  )
  const [selectedOrderId, setSelectedOrderId] = useState('')
  const [costs, setCosts] = useState<Record<string, OrderCostInput>>({})
  const [draft, setDraft] = useState<OrderCostInput>({
    filamentG: '200',
    packages: 1,
    shippingCostHuf: '',
    extraCostHuf: '0',
    filamentHufPerKg: null,
  })

  useEffect(() => {
    setCosts(loadCosts())
  }, [])

  useEffect(() => {
    if (!selectedOrderId && orderIds[0]) setSelectedOrderId(orderIds[0])
  }, [orderIds, selectedOrderId])

  useEffect(() => {
    if (!selectedOrderId) return
    const saved = costs[selectedOrderId]
    if (saved) setDraft(saved)
    else
      setDraft({
        filamentG: '200',
        packages: 1,
        shippingCostHuf: '',
        extraCostHuf: '0',
        filamentHufPerKg: null,
      })
  }, [selectedOrderId, costs])

  const persist = useCallback((next: Record<string, OrderCostInput>) => {
    setCosts(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }, [])

  const margin = useMemo(() => {
    if (!selectedOrderId) return null
    try {
      return orderMargin(selectedOrderId, ledgerEntries, draft)
    } catch {
      return null
    }
  }, [selectedOrderId, ledgerEntries, draft])

  const pnls = useMemo(() => {
    return ledgerEntries
      .filter((e) => e.orderId === selectedOrderId)
      .map((e) => cryptoPnl(e, rateLogs))
  }, [ledgerEntries, rateLogs, selectedOrderId])

  if (orderIds.length === 0) {
    return <p className="text-muted text-sm">Nincs főkönyvi tétel – a kalkulátor rendeléshez kötött.</p>
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        A költségadatok csak a böngésződben tárolódnak (nem módosítjuk az adatbázist). PETG alapérték:{' '}
        {DEFAULT_CRYPTO_TREASURY_SETTINGS.filamentFtKg} Ft/kg (1800–2500 Ft/kg sáv közepe – figyelmeztetés).
        Csomagolás: {DEFAULT_CRYPTO_TREASURY_SETTINGS.csomagolasFtCsomag} Ft/csomag. Ingyenes szállítás határ:{' '}
        {DEFAULT_CRYPTO_TREASURY_SETTINGS.ingyenesSzallitasHatarFt} Ft.
      </p>

      <div className="flex flex-wrap gap-3 items-end">
        <label className="text-sm">
          <span className="block text-muted mb-1">Rendelés</span>
          <select
            className="rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-sm"
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
          >
            {orderIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white"
          onClick={() => persist({ ...costs, [selectedOrderId]: draft })}
        >
          Költségek mentése (helyi)
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Filament (gramm)" value={draft.filamentG} onChange={(v) => setDraft({ ...draft, filamentG: v })} />
        <Field
          label="Csomagok száma"
          value={String(draft.packages)}
          onChange={(v) => setDraft({ ...draft, packages: Math.max(0, Number(v) || 0) })}
        />
        <Field
          label="Szállítási költség (Ft)"
          value={draft.shippingCostHuf ?? ''}
          onChange={(v) => setDraft({ ...draft, shippingCostHuf: v || null })}
        />
        <Field label="Egyéb költség (Ft)" value={draft.extraCostHuf} onChange={(v) => setDraft({ ...draft, extraCostHuf: v })} />
        <Field
          label="Filament Ft/kg (üres = alapérték)"
          value={draft.filamentHufPerKg ?? ''}
          onChange={(v) => setDraft({ ...draft, filamentHufPerKg: v.trim() ? v : null })}
        />
      </div>

      {margin && (
        <section className="rounded-xl border border-[var(--border)] bg-background p-4 text-sm space-y-2">
          <h3 className="font-semibold">Nettó árrés (tájékoztató)</h3>
          {margin.koltsegMegadva ? (
            <ul className="space-y-1">
              <li>Bevétel: {formatHuf(margin.bevetelFt as number)}</li>
              <li>Anyag: {formatHuf(margin.anyagFt as number)}</li>
              <li>Csomagolás: {formatHuf(margin.csomagolasFt as number)}</li>
              <li>Szállítás: {formatHuf(margin.szallitasFt as number)}</li>
              <li>
                Nettó árrés: {formatHuf(margin.nettoMarzsFt as number)} ({String(margin.marzsSzazalek)}%)
              </li>
            </ul>
          ) : (
            <p className="text-muted">Nincs költségadat – árrés nem számolható.</p>
          )}
          {(margin.figyelmeztetesek as string[])?.map((w) => (
            <p key={w} className="text-amber-200/90 text-xs">
              {w}
            </p>
          ))}
          <p className="text-xs text-muted border-t border-[var(--border)] pt-2">
            ÁFA / adó: {(margin.afaEsAdoteher as { minosites: string }).minosites}
          </p>
        </section>
      )}

      {pnls.length > 0 && (
        <section className="rounded-xl border border-[var(--border)] bg-background p-4 text-sm space-y-3">
          <h3 className="font-semibold">Árfolyamkülönbözet (könyvelői ellenőrzés szükséges)</h3>
          {pnls.map((p) => (
            <div key={String(p.entryId)} className="border-t border-[var(--border)] pt-2 first:border-0 first:pt-0">
              <p className="font-mono text-xs">
                #{String(p.entryId)} · {String(p.asset)} · maradék {String(p.maradekMennyiseg)}
              </p>
              <p>
                Realizált: {formatHuf(p.realizaltKulonbozetFt as number)} · Nem realizált:{' '}
                {p.nemRealizaltKulonbozetFt === null ? '—' : formatHuf(p.nemRealizaltKulonbozetFt as number)}
              </p>
              {p.megjegyzes ? <p className="text-xs text-muted">{String(p.megjegyzes)}</p> : null}
            </div>
          ))}
        </section>
      )}
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <label className="text-sm block">
      <span className="text-muted block mb-1">{label}</span>
      <input
        className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}
