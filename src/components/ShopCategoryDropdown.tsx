'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { getCategoryName, threeDSubcategories } from '@/lib/data'
import { getShopCategoryIcon } from '@/lib/shop-category-icons'
import { SHOP_DEALS_KATEGORIA_QUERY } from '@/lib/shop-deals-category'
import { useLocale } from '@/context/LocaleContext'

type ShopCategoryDropdownProps = {
  selectedSlug: string
  onSelect: (slug: string) => void
  className?: string
}

export function ShopCategoryDropdown({ selectedSlug, onSelect, className = '' }: ShopCategoryDropdownProps) {
  const { t, locale } = useLocale()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const isDeals = selectedSlug === SHOP_DEALS_KATEGORIA_QUERY
  const selectedCat = threeDSubcategories.find((c) => c.slug === selectedSlug)
  const SelectedIcon = getShopCategoryIcon(selectedSlug)
  const label = isDeals
    ? t('nav.saleProducts')
    : selectedCat
      ? getCategoryName(selectedCat, locale)
      : t('nav.allProducts')

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  useEffect(() => {
    setOpen(false)
  }, [selectedSlug])

  function pick(slug: string) {
    onSelect(slug)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={`relative w-full sm:w-auto sm:min-w-[14rem] ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2 text-sm font-medium text-foreground shadow-sm hover:bg-[var(--border)]/40 transition-colors"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listId}
      >
        <span className="flex min-w-0 items-center gap-2">
          <SelectedIcon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden />
          <span className="truncate">{label}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 z-40 mt-1 max-h-[min(16rem,50vh)] overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--card-bg)] py-1 shadow-lg"
        >
          <li role="option" aria-selected={!selectedSlug}>
            <button
              type="button"
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                !selectedSlug ? 'bg-[var(--border)] font-semibold text-accent' : 'hover:bg-[var(--border)]/60'
              }`}
              onClick={() => pick('')}
            >
              <LayoutGridIcon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              {t('nav.allProducts')}
            </button>
          </li>
          <li role="option" aria-selected={isDeals}>
            <button
              type="button"
              className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                isDeals ? 'bg-[var(--border)] font-semibold text-accent' : 'hover:bg-[var(--border)]/60'
              }`}
              onClick={() => pick(SHOP_DEALS_KATEGORIA_QUERY)}
            >
              {(() => {
                const DealsIcon = getShopCategoryIcon(SHOP_DEALS_KATEGORIA_QUERY)
                return (
                  <DealsIcon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden />
                )
              })()}
              {t('nav.saleProducts')}
            </button>
          </li>
          {threeDSubcategories.map((cat) => {
            const Icon = getShopCategoryIcon(cat.slug)
            const active = selectedSlug === cat.slug
            return (
              <li key={cat.slug} role="option" aria-selected={active}>
                <button
                  type="button"
                  className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                    active ? 'bg-[var(--border)] font-semibold text-accent' : 'hover:bg-[var(--border)]/60'
                  }`}
                  onClick={() => pick(cat.slug)}
                >
                  <Icon className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" aria-hidden />
                  {getCategoryName(cat, locale)}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function LayoutGridIcon({ className }: { className?: string }) {
  const Icon = getShopCategoryIcon('')
  return <Icon className={className} aria-hidden />
}