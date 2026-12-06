'use client'

import { usePathname, useSearchParams, useRouter } from 'next/navigation'
import { shopListPath, type ShopSegment } from '@/lib/shop-routes'
import { useMemo, useCallback, useState, useEffect } from 'react'
import { mockProducts, is3DProduct, getMaxQty } from '@/lib/data'
import { ShopCategoryDropdown } from '@/components/ShopCategoryDropdown'
import type { Product } from '@/lib/data'
import { AUTO_HIDE_FILTERS_BELOW_COUNT, isSaleActive } from '@/lib/storefront-config'
import { isEligibleForDealPopup } from '@/lib/shop-deals-eligibility'
import {
  isShopDealsKategoria,
  SHOP_DEALS_KATEGORIA_QUERY,
  SHOP_DEALS_VIEW_ID,
} from '@/lib/shop-deals-category'
import { SlidersHorizontal } from 'lucide-react'
import { ProductCard } from '@/components/ProductCard'
import { ProductStaggerItem } from '@/components/ProductStaggerItem'
import { SearchNoResultsEmptyState } from '@/components/empty-states/SearchNoResultsEmptyState'
import { ShopFiltersDrawer } from '@/components/ShopFiltersDrawer'
import { useLocale } from '@/context/LocaleContext'
import { matchesProductSearch } from '@/lib/product-search'

const defaultStockProducts = mockProducts.filter((p) => p.type !== 'sourcing_deal')

type SortOption = 'newest' | 'price-asc' | 'price-desc'

type ShopContentProps = {
  /** Szerverről betöltött stock termékek (DB vagy mock). Ha nincs megadva, mockProducts-ból szűr. */
  initialProducts?: Product[]
  /** /shop szegmens – URL kategória helyett (2. szakasz). */
  shopSegment?: ShopSegment
  /** Lista oldal alap útvonal (query sync). */
  listBasePath?: string
}

export function ShopContent({ initialProducts, shopSegment, listBasePath }: ShopContentProps = {}) {
  const stockProducts = initialProducts ?? defaultStockProducts
  const { t, locale } = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const effectiveListBase =
    listBasePath ??
    (pathname.startsWith('/shop')
      ? pathname
      : shopSegment && shopSegment !== 'all'
        ? shopListPath(shopSegment)
        : '/termekek')

  const categoryFromSegment = shopSegment === 'outlet' ? '__outlet__' : ''

  const rawKategoria = categoryFromSegment || (searchParams.get('kategoria') ?? '')
  const legacySub = searchParams.get('sub') ?? ''
  const selectedCategorySlug = isShopDealsKategoria(rawKategoria)
    ? SHOP_DEALS_VIEW_ID
    : legacySub ||
      (rawKategoria && rawKategoria !== '3d-nyomtatott' ? rawKategoria : '') ||
      ''
  const searchQuery = searchParams.get('kereses') ?? ''
  const sizeFilter = searchParams.get('size') ?? ''
  const priceMin = searchParams.get('priceMin') ?? ''
  const priceMax = searchParams.get('priceMax') ?? ''
  const conditionFilter = searchParams.get('condition') ?? ''
  const sort = (searchParams.get('sort') as SortOption) || 'newest'

  const catalogProducts = useMemo(
    () => stockProducts.filter((p) => getMaxQty(p) > 0),
    [stockProducts]
  )

  const setParams = useCallback(
    (updates: Record<string, string>) => {
      const next = new URLSearchParams(searchParams.toString())
      for (const [key, value] of Object.entries(updates)) {
        if (value === '' || value === 'newest') next.delete(key)
        else next.set(key, value)
      }
      const qs = next.toString()
      router.replace(qs ? `${effectiveListBase}?${qs}` : effectiveListBase, { scroll: false })
    },
    [router, searchParams, effectiveListBase]
  )
  const setCategory = useCallback(
    (slug: string) => setParams({ kategoria: slug, sub: '' }),
    [setParams]
  )

  /** Keresésnél teljes katalógus; egyébként összes vagy kiválasztott alkategória. */
  const productsForView = useMemo(() => {
    if (searchQuery) return catalogProducts
    if (selectedCategorySlug === '__outlet__') {
      return catalogProducts.filter((p) => !is3DProduct(p))
    }
    if (selectedCategorySlug === SHOP_DEALS_VIEW_ID) {
      return catalogProducts.filter((p) => isEligibleForDealPopup(p))
    }
    if (!selectedCategorySlug) return catalogProducts
    return catalogProducts.filter((p) => p.category === selectedCategorySlug)
  }, [selectedCategorySlug, catalogProducts, searchQuery])

  const filtered = useMemo(() => {
    let list = [...productsForView]
    if (searchQuery) list = list.filter((p) => matchesProductSearch(p, searchQuery, locale))
    if (sizeFilter) {
      list = list.filter((p) =>
        p.variants?.some((v) => v.size?.toLowerCase() === sizeFilter.toLowerCase())
      )
    }
    if (priceMin) {
      const min = Number(priceMin)
      if (!Number.isNaN(min)) list = list.filter((p) => (p.discountPriceHuf ?? p.priceHuf) >= min)
    }
    if (priceMax) {
      const max = Number(priceMax)
      if (!Number.isNaN(max)) list = list.filter((p) => (p.discountPriceHuf ?? p.priceHuf) <= max)
    }
    if (conditionFilter) list = list.filter((p) => p.condition === conditionFilter)
    if (sort === 'newest') list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0))
    if (sort === 'price-asc') list.sort((a, b) => (a.discountPriceHuf ?? a.priceHuf) - (b.discountPriceHuf ?? b.priceHuf))
    if (sort === 'price-desc') list.sort((a, b) => (b.discountPriceHuf ?? b.priceHuf) - (a.discountPriceHuf ?? a.priceHuf))
    return list
  }, [productsForView, searchQuery, sizeFilter, priceMin, priceMax, conditionFilter, sort, locale])

  const conditions = Array.from(new Set(productsForView.map((p) => p.condition)))
  const sizes = Array.from(
    new Set(productsForView.flatMap((p) => p.variants?.map((v) => v.size).filter(Boolean) ?? []))
  ).filter(Boolean) as string[]
  const pageTitle = t('pages.productsTitle')
  const showFilters = filtered.length >= AUTO_HIDE_FILTERS_BELOW_COUNT || sizes.length > 1 || conditions.length > 1
  const saleAlternatives = useMemo(() => {
    const sales = catalogProducts.filter((p) => isSaleActive(p)).slice(0, 6)
    if (sales.length > 0) return sales
    return catalogProducts.slice(0, 6)
  }, [catalogProducts])
  const saleAlternativesAreOnSale = useMemo(
    () => saleAlternatives.some((p) => isSaleActive(p)),
    [saleAlternatives]
  )

  const INITIAL_PAGE_SIZE = 12
  const PAGE_SIZE = 12
  const [visibleCount, setVisibleCount] = useState(INITIAL_PAGE_SIZE)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const activeFilterCount = useMemo(() => {
    let count = 0
    if (sizeFilter) count++
    if (priceMin) count++
    if (priceMax) count++
    if (conditionFilter) count++
    return count
  }, [sizeFilter, priceMin, priceMax, conditionFilter])
  useEffect(() => {
    setVisibleCount(INITIAL_PAGE_SIZE)
  }, [selectedCategorySlug, searchQuery, sizeFilter, priceMin, priceMax, conditionFilter, sort])
  const visibleProducts = filtered.slice(0, visibleCount)
  const hasMore = filtered.length > visibleCount

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 mb-3">
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-foreground">{pageTitle}</h1>
        {!searchQuery && (
          <ShopCategoryDropdown
            selectedSlug={
              selectedCategorySlug === '__outlet__'
                ? ''
                : selectedCategorySlug === SHOP_DEALS_VIEW_ID
                  ? SHOP_DEALS_KATEGORIA_QUERY
                  : selectedCategorySlug
            }
            onSelect={setCategory}
            className="sm:max-w-xs"
          />
        )}
      </div>
      {searchQuery && (
        <p className="text-muted text-sm mb-3">
          {t('common.search')}: &quot;{searchQuery}&quot;
        </p>
      )}

      <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
        {showFilters && (
          <aside className="hidden lg:block lg:w-56 shrink-0">
            <div className="sticky top-24">
              <ShopFilterFields
                t={t}
                priceMin={priceMin}
                priceMax={priceMax}
                sizeFilter={sizeFilter}
                conditionFilter={conditionFilter}
                sizes={sizes}
                conditions={conditions}
                setParams={setParams}
              />
            </div>
          </aside>
        )}

        <div className="flex-1 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            {!(searchQuery && filtered.length === 0) && (
              <p className="text-muted text-sm">{t('product.productsCount', { count: filtered.length })}</p>
            )}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              {showFilters && (
                <button
                  type="button"
                  onClick={() => setFiltersOpen(true)}
                  className="lg:hidden inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground text-sm font-medium hover:bg-[var(--border)] transition-colors"
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden />
                  <span>{t('common.filters')}</span>
                  {activeFilterCount > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-accent text-white text-xs font-semibold">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              )}
              <select
                value={sort}
                onChange={(e) => setParams({ sort: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground text-sm"
              >
                <option value="newest">{t('common.sortNewest')}</option>
                <option value="price-asc">{t('common.sortPriceAsc')}</option>
                <option value="price-desc">{t('common.sortPriceDesc')}</option>
              </select>
            </div>
          </div>
          <div
            key={selectedCategorySlug}
            className="grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {visibleProducts.map((p, i) => (
              <ProductStaggerItem key={p.id} index={i}>
                <ProductCard product={p} priority={i < 4} />
              </ProductStaggerItem>
            ))}
          </div>
          {hasMore && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="px-6 py-3 border-2 border-[var(--border)] text-foreground font-medium rounded-lg hover:bg-[var(--border)] transition-colors"
              >
                {t('common.loadMore')}
              </button>
            </div>
          )}
          {filtered.length === 0 && (
            searchQuery ? (
              <>
                <SearchNoResultsEmptyState query={searchQuery} />
                {saleAlternatives.length > 0 && (
                  <section className="mt-10 text-left" aria-labelledby="search-sale-heading">
                    <h2
                      id="search-sale-heading"
                      className="font-heading text-xl font-semibold text-foreground mb-6"
                    >
                      {t(
                        saleAlternativesAreOnSale
                          ? 'search.saleAlternativesTitle'
                          : 'search.browseAlternativesTitle'
                      )}
                    </h2>
                    <div className="grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {saleAlternatives.map((p, i) => (
                        <ProductStaggerItem key={p.id} index={i}>
                          <ProductCard product={p} priority={i < 3} />
                        </ProductStaggerItem>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : selectedCategorySlug === SHOP_DEALS_VIEW_ID ? (
              <p className="text-muted text-center py-12">{t('shop.noActiveDeals')}</p>
            ) : (
              <p className="text-muted text-center py-12">{t('common.noResults')}</p>
            )
          )}
        </div>
      </div>

      {showFilters && (
        <ShopFiltersDrawer isOpen={filtersOpen} onClose={() => setFiltersOpen(false)}>
          <ShopFilterFields
            t={t}
            priceMin={priceMin}
            priceMax={priceMax}
            sizeFilter={sizeFilter}
            conditionFilter={conditionFilter}
            sizes={sizes}
            conditions={conditions}
            setParams={setParams}
          />
        </ShopFiltersDrawer>
      )}
    </div>
  )
}

type ShopFilterFieldsProps = {
  t: (key: string) => string
  priceMin: string
  priceMax: string
  sizeFilter: string
  conditionFilter: string
  sizes: string[]
  conditions: string[]
  setParams: (updates: Record<string, string>) => void
}

function ShopFilterFields({
  t,
  priceMin,
  priceMax,
  sizeFilter,
  conditionFilter,
  sizes,
  conditions,
  setParams,
}: ShopFilterFieldsProps) {
  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-foreground mb-2">{t('common.filterPrice')}</label>
        <div className="flex gap-2">
          <input
            type="number"
            placeholder="Min"
            value={priceMin}
            onChange={(e) => setParams({ priceMin: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground"
          />
          <input
            type="number"
            placeholder="Max"
            value={priceMax}
            onChange={(e) => setParams({ priceMax: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground"
          />
        </div>
      </div>
      {sizes.length > 0 && (
        <div>
          <label className="block text-sm font-medium text-foreground mb-2">{t('common.filterSize')}</label>
          <select
            value={sizeFilter}
            onChange={(e) => setParams({ size: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground"
          >
            <option value="">{t('common.allSizes')}</option>
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className="block text-sm font-medium text-foreground mb-2">{t('common.filterCondition')}</label>
        <select
          value={conditionFilter}
          onChange={(e) => setParams({ condition: e.target.value })}
          className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-background text-foreground"
        >
          <option value="">{t('common.allConditions')}</option>
          {conditions.map((c) => (
            <option key={c} value={c}>
              {t(`condition.${c}`)}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
