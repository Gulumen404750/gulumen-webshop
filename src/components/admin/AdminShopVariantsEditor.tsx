'use client'

import { useCallback, useEffect, useState } from 'react'

type Variant = {
  id: string
  sku: string
  size: string | null
  label: string | null
  stock: number
  purchaseCostHuf: number | null
  priceHuf: number | null
  priceEur: number | null
  active: boolean
  profit?: { marginHuf: number; marginPercent: number } | null
}

type Props = { productId: string }

export function AdminShopVariantsEditor({ productId }: Props) {
  const [variants, setVariants] = useState<Variant[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<string | null>(null)
  const [draft, setDraft] = useState({
    sku: '',
    size: '',
    stock: '0',
    purchaseCostHuf: '',
    priceHuf: '',
  })

  const load = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/admin/products/${productId}/variants`, { credentials: 'include' })
    const data = await res.json()
    setVariants(data.variants ?? [])
    setLoading(false)
  }, [productId])

  useEffect(() => {
    if (productId && productId !== 'new') void load()
    else setLoading(false)
  }, [productId, load])

  async function addVariant(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    const res = await fetch(`/api/admin/products/${productId}/variants`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: draft.sku,
        size: draft.size || null,
        stock: Number(draft.stock),
        purchaseCostHuf: draft.purchaseCostHuf ? Number(draft.purchaseCostHuf) : null,
        priceHuf: draft.priceHuf ? Number(draft.priceHuf) : null,
      }),
    })
    if (!res.ok) {
      setMessage('Mentés sikertelen')
      return
    }
    setDraft({ sku: '', size: '', stock: '0', purchaseCostHuf: '', priceHuf: '' })
    await load()
  }

  async function removeVariant(id: string) {
    if (!confirm('Törlöd a változatot?')) return
    await fetch(`/api/admin/products/${productId}/variants/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    await load()
  }

  if (productId === 'new') {
    return (
      <p className="text-sm text-muted">A méret/SKU változatok a termék első mentése után adhatók hozzá.</p>
    )
  }

  return (
    <section className="mt-8 pt-8 border-t border-[var(--border)]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-lg font-semibold">Shop méretváltozatok (SKU / készlet / profit)</h2>
        <CsvLinks />
      </div>
      {loading ? (
        <p className="text-sm text-muted">Betöltés…</p>
      ) : (
        <>
          {variants.length === 0 ? (
            <p className="text-sm text-muted mb-4">Még nincs változat. Adj hozzá méretet vagy importálj CSV-t.</p>
          ) : (
            <VariantsTable variants={variants} onDelete={removeVariant} />
          )}
          <form onSubmit={addVariant} className="mt-4 grid gap-2 sm:grid-cols-6 text-sm">
            <input
              placeholder="SKU"
              required
              className="border rounded px-2 py-1"
              value={draft.sku}
              onChange={(e) => setDraft((d) => ({ ...d, sku: e.target.value }))}
            />
            <input
              placeholder="Méret"
              className="border rounded px-2 py-1"
              value={draft.size}
              onChange={(e) => setDraft((d) => ({ ...d, size: e.target.value }))}
            />
            <input
              placeholder="Készlet"
              className="border rounded px-2 py-1"
              value={draft.stock}
              onChange={(e) => setDraft((d) => ({ ...d, stock: e.target.value }))}
            />
            <input
              placeholder="Beszerzés Ft"
              className="border rounded px-2 py-1"
              value={draft.purchaseCostHuf}
              onChange={(e) => setDraft((d) => ({ ...d, purchaseCostHuf: e.target.value }))}
            />
            <input
              placeholder="Eladási Ft"
              className="border rounded px-2 py-1"
              value={draft.priceHuf}
              onChange={(e) => setDraft((d) => ({ ...d, priceHuf: e.target.value }))}
            />
            <button type="submit" className="bg-accent text-white rounded px-3 py-1 font-medium">
              Hozzáadás
            </button>
          </form>
          {message && <p className="text-red-600 text-sm mt-2">{message}</p>}
        </>
      )}
    </section>
  )
}

function CsvLinks() {
  return (
    <p className="flex gap-3 text-sm">
      {/* API fájlletöltés, nem App Router oldal. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/api/admin/products/variants/export" className="text-accent underline">
        CSV export
      </a>
      <label className="text-accent underline cursor-pointer">
        CSV import
        <input
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            const text = await file.text()
            await fetch('/api/admin/products/variants/import', {
              method: 'POST',
              credentials: 'include',
              body: text,
            })
            window.location.reload()
          }}
        />
      </label>
    </p>
  )
}

function VariantsTable({
  variants,
  onDelete,
}: {
  variants: Variant[]
  onDelete: (id: string) => void
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="text-left text-muted border-b">
            <th className="py-2">SKU</th>
            <th>Méret</th>
            <th>Készlet</th>
            <th>Beszerzés</th>
            <th>Ár</th>
            <th>Margin %</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {variants.map((v) => (
            <tr key={v.id} className="border-b border-[var(--border)]">
              <td className="py-2 font-mono text-xs">{v.sku}</td>
              <td>{v.size ?? '—'}</td>
              <td>{v.stock}</td>
              <td>{v.purchaseCostHuf?.toLocaleString('hu-HU') ?? '—'}</td>
              <td>{v.priceHuf?.toLocaleString('hu-HU') ?? '—'}</td>
              <td>{v.profit?.marginPercent != null ? `${v.profit.marginPercent.toFixed(1)}%` : '—'}</td>
              <td>
                <button type="button" className="text-red-600" onClick={() => onDelete(v.id)}>
                  Törlés
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}