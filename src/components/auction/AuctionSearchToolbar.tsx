'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'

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

  function setSort(id: string) {
    const next = new URLSearchParams(params.toString())
    if (id) next.set('sort', id)
    else next.delete('sort')
    router.push(`/auction/search?${next.toString()}`)
  }

  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center gap-2 justify-between text-sm">
        <span className="text-muted">
          {category ? `Kategória: ${category}` : 'Összes kategória'}
          {q ? ` · „${q}”` : ''}
        </span>
        {(category || q || sort) && (
          <Link href="/auction/search" className="text-violet-500 hover:underline text-xs">
            Szűrők törlése
          </Link>
        )}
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