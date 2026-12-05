'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'

const SORTS = [
  { id: '', label: 'Relevancia' },
  { id: 'new', label: 'Legújabb' },
  { id: 'ending', label: 'Hamarosan lejár' },
  { id: 'popular', label: 'Legtöbb licit' },
] as const

export function AuctionSearchToolbar() {
  const router = useRouter()
  const params = useSearchParams()
  const sort = params.get('sort') ?? ''
  const category = params.get('category') ?? ''
  const q = params.get('q') ?? ''
  const brand = params.get('brand') ?? ''
  const size = params.get('size') ?? ''
  const color = params.get('color') ?? ''

  const [draftBrand, setDraftBrand] = useState(brand)
  const [draftSize, setDraftSize] = useState(size)
  const [draftColor, setDraftColor] = useState(color)

  function setSort(id: string) {
    const next = new URLSearchParams(params.toString())
    if (id) next.set('sort', id)
    else next.delete('sort')
    router.push(`/auction/search?${next.toString()}`)
  }

  function applyAttributeFilters() {
    const next = new URLSearchParams(params.toString())
    if (draftBrand.trim()) next.set('brand', draftBrand.trim())
    else next.delete('brand')
    if (draftSize.trim()) next.set('size', draftSize.trim())
    else next.delete('size')
    if (draftColor.trim()) next.set('color', draftColor.trim())
    else next.delete('color')
    router.push(`/auction/search?${next.toString()}`)
  }

  const hasFilters = Boolean(category || q || sort || brand || size || color)

  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2 justify-between text-sm">
        <span className="text-muted">
          {category ? `Kategória: ${category}` : 'Összes kategória'}
          {brand ? ` · Márka: ${brand}` : ''}
          {size ? ` · Méret: ${size}` : ''}
          {color ? ` · Szín: ${color}` : ''}
          {q ? ` · „${q}”` : ''}
        </span>
        {hasFilters && (
          <Link href="/auction/search" className="text-violet-500 hover:underline text-xs">
            Szűrők törlése
          </Link>
        )}
      </div>
      <div className="rounded-2xl border border-violet-500/15 bg-[var(--card-bg)] p-3 sm:p-4 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Attribútum szűrők</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            className="rounded-lg border bg-background px-2 py-1.5 text-sm"
            placeholder="Márka"
            value={draftBrand}
            onChange={(e) => setDraftBrand(e.target.value)}
          />
          <input
            className="rounded-lg border bg-background px-2 py-1.5 text-sm"
            placeholder="Méret"
            value={draftSize}
            onChange={(e) => setDraftSize(e.target.value)}
          />
          <input
            className="rounded-lg border bg-background px-2 py-1.5 text-sm"
            placeholder="Szín"
            value={draftColor}
            onChange={(e) => setDraftColor(e.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={applyAttributeFilters}
          className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white"
        >
          Szűrés alkalmazása
        </button>
      </div>
      <div className="rounded-2xl border border-violet-500/15 bg-[var(--card-bg)] p-3 sm:p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">Rendezés</p>
        <div className="flex flex-wrap gap-2">
          {SORTS.map((s) => (
            <button
              key={s.id || 'default'}
              type="button"
              onClick={() => setSort(s.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                sort === s.id
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'border-[var(--border)] text-muted hover:border-violet-400/40'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}