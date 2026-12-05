'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

const CATEGORIES = ['Ruházat', 'Cipő', 'Elektronika', 'Otthon', 'Sport', 'Gyűjtemény'] as const

export function AuctionCategoryStrip() {
  const params = useSearchParams()
  const active = params.get('category') ?? ''

  return (
    <nav aria-label="Kategóriák" className="-mx-1 overflow-x-auto scrollbar-none">
      <ul className="flex gap-2 px-1 pb-1 min-w-min">
        <li>
          <Link
            href="/auction/search"
            className={`inline-block whitespace-nowrap rounded-full px-4 py-2 text-xs sm:text-sm font-medium border transition-colors ${
              !active
                ? 'bg-violet-600 text-white border-violet-600'
                : 'border-violet-500/25 text-muted hover:border-violet-400/50'
            }`}
          >
            Összes
          </Link>
        </li>
        {CATEGORIES.map((cat) => {
          const on = active === cat
          return (
            <li key={cat}>
              <Link
                href={`/auction/search?category=${encodeURIComponent(cat)}`}
                className={`inline-block whitespace-nowrap rounded-full px-4 py-2 text-xs sm:text-sm font-medium border transition-colors ${
                  on
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'border-violet-500/25 text-muted hover:border-violet-400/50'
                }`}
              >
                {cat}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}