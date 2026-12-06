'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  deliveryMethodKey,
  parseDeliveryMethodKey,
  type MarketplaceDeliveryKind,
} from '@/lib/shipping/marketplace-delivery'
import type { MarketplaceShippingCatalog } from '@/lib/shipping/marketplace-shipping-catalog'

type Props = {
  selectedKeys: string[]
  onSelectedKeysChange: (keys: string[]) => void
  note: string
  onNoteChange: (note: string) => void
  onCatalogLoaded?: (catalog: MarketplaceShippingCatalog) => void
}

export function AuctionCreateShippingStep({
  selectedKeys,
  onSelectedKeysChange,
  note,
  onNoteChange,
  onCatalogLoaded,
}: Props) {
  const [catalog, setCatalog] = useState<MarketplaceShippingCatalog | null>(null)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/shipping/marketplace-catalog?country=HU')
        const data = (await res.json()) as MarketplaceShippingCatalog
        if (!res.ok) throw new Error('load_failed')
        if (!cancelled) {
          setCatalog(data)
          onCatalogLoaded?.(data)
        }
      } catch {
        if (!cancelled) setLoadError('Nem sikerült betölteni a szállítási lehetőségeket.')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const activeOptions = useMemo(
    () => catalog?.options.filter((o) => o.active) ?? [],
    [catalog]
  )
  const inactiveOptions = useMemo(
    () => catalog?.options.filter((o) => !o.active) ?? [],
    [catalog]
  )

  function toggleKey(key: string) {
    if (selectedKeys.includes(key)) {
      onSelectedKeysChange(selectedKeys.filter((k) => k !== key))
    } else {
      onSelectedKeysChange([...selectedKeys, key])
    }
  }

  return (
    <section className="space-y-4">
      <p className="text-sm text-muted">
        Válaszd ki, mely szállítási módokat vállalod. A vevő (aukció nyertese vagy fix áras vásárló) a termék árán
        <strong className="text-foreground"> felül</strong> fizeti a választott szállítás díját, fizetés előtt külön
        látva. A webshop 25 000 Ft ingyenes szállítási szabálya a piactéren nem érvényes.
      </p>

      {loadError && <p className="text-sm text-red-600">{loadError}</p>}
      {!catalog && !loadError && <p className="text-sm text-muted">Szállítási módok betöltése…</p>}

      {catalog && (
        <>
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold">Vállalt szállítási módok</legend>
            {activeOptions.length === 0 && (
              <p className="text-sm text-amber-700 dark:text-amber-400">
                Jelenleg egyetlen futár sincs aktívan bekötve. Az admin szállítás beállítások és a futár env
                változók szükségesek.
              </p>
            )}
            <ul className="space-y-2">
              {activeOptions.map((opt) => {
                const key = deliveryMethodKey(opt.carrierId, opt.kind as MarketplaceDeliveryKind)
                const checked = selectedKeys.includes(key)
                return (
                  <li key={key}>
                    <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] p-3 cursor-pointer hover:border-violet-400/40">
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={checked}
                        onChange={() => toggleKey(key)}
                      />
                      <span className="text-sm">
                        <span className="font-medium text-foreground">
                          {opt.carrierLabel} – {opt.kindLabel}
                        </span>
                        <span className="block text-muted text-xs mt-0.5">
                          Becsült díj a vevőnek: {opt.feeHuf!.toLocaleString('hu-HU')} Ft
                          {opt.courierMode === 'sandbox' ? ' · BÉTA (szimulált)' : ''}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>

          {inactiveOptions.length > 0 && (
            <details className="text-xs text-muted rounded-xl border border-dashed border-[var(--border)] p-3">
              <summary className="cursor-pointer font-medium text-foreground">
                Nem választható módok ({inactiveOptions.length}) – mi hiányzik
              </summary>
              <ul className="mt-2 space-y-2 list-disc pl-4">
                {inactiveOptions.map((opt) => (
                  <li key={`${opt.carrierId}:${opt.kind}`}>
                    <span className="text-foreground">
                      {opt.carrierLabel} – {opt.kindLabel}
                    </span>
                    {opt.inactiveReason ? ` — ${opt.inactiveReason}` : ''}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {catalog.integrationNotes.length > 0 && (
            <p className="text-xs text-muted">
              Integráció: {catalog.integrationNotes[0]}
              {catalog.integrationNotes.length > 1 ? ` (+${catalog.integrationNotes.length - 1} további)` : ''}
            </p>
          )}
        </>
      )}

      <label className="block space-y-1 text-sm">
        <span className="font-medium">Megjegyzés a vevőnek (opcionális)</span>
        <textarea
          className="w-full min-h-[80px] rounded-xl border border-[var(--border)] bg-background px-3 py-2 text-sm"
          value={note}
          onChange={(e) => onNoteChange(e.target.value)}
          placeholder="Pl. csomagolás, átvételi idő…"
        />
      </label>
    </section>
  )
}

export function shippingKeysToOffered(
  keys: string[]
): Array<{ carrierId: string; kind: MarketplaceDeliveryKind }> {
  const out: Array<{ carrierId: string; kind: MarketplaceDeliveryKind }> = []
  for (const key of keys) {
    const parsed = parseDeliveryMethodKey(key)
    if (parsed) out.push(parsed)
  }
  return out
}