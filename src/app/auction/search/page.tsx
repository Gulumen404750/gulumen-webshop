import { Suspense } from 'react'
import { searchAuctionListingCards, fetchAuctionListingCards } from '@/lib/auction-catalog'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'
import { AuctionSearchToolbar } from '@/components/auction/AuctionSearchToolbar'
import { AuctionCategoryStrip } from '@/components/auction/AuctionCategoryStrip'
import { getServerLocale } from '@/lib/server-locale'

type SearchParams = {
  q?: string
  sort?: string
  category?: string
  brand?: string
  size?: string
  color?: string
  material?: string
  condition?: string
  categoryNodeId?: string
  minPrice?: string
  maxPrice?: string
}

type Props = {
  searchParams: Promise<SearchParams>
}

function parseFilters(params: SearchParams) {
  const min = params.minPrice ? Number(params.minPrice) : undefined
  const max = params.maxPrice ? Number(params.maxPrice) : undefined
  return {
    brand: params.brand?.trim() || undefined,
    size: params.size?.trim() || undefined,
    color: params.color?.trim() || undefined,
    material: params.material?.trim() || undefined,
    conditionLabel: params.condition?.trim() || undefined,
    category: params.category?.trim() || undefined,
    categoryNodeId: params.categoryNodeId?.trim() || undefined,
    minPriceHuf: min != null && Number.isFinite(min) ? min : undefined,
    maxPriceHuf: max != null && Number.isFinite(max) ? max : undefined,
  }
}

export default async function AuctionSearchPage({ searchParams }: Props) {
  const locale = await getServerLocale()
  const resolvedSearchParams = await searchParams
  const q = resolvedSearchParams.q?.trim() ?? ''
  const sort = resolvedSearchParams.sort ?? ''
  const filters = parseFilters(resolvedSearchParams)

  let listings =
    q.length > 0
      ? await searchAuctionListingCards(q, 24, locale, filters)
      : await fetchAuctionListingCards({ limit: 24, locale, ...filters })

  if (sort === 'ending') {
    listings = await fetchAuctionListingCards({ endingWithinHours: 48, limit: 24, locale, ...filters })
  } else if (sort === 'new') {
    listings = await fetchAuctionListingCards({ orderBy: 'createdAt', limit: 24, locale, ...filters })
  } else if (sort === 'popular') {
    listings = await fetchAuctionListingCards({
      orderBy: 'bids',
      minBidCount: 1,
      limit: 24,
      locale,
      ...filters,
    })
  }

  return (
    <div>
      <h1 className="font-heading text-2xl font-bold mb-4">Aukciók</h1>
      <Suspense fallback={null}>
        <AuctionCategoryStrip />
      </Suspense>
      <Suspense fallback={null}>
        <AuctionSearchToolbar />
      </Suspense>
      {listings.length === 0 ? (
        <p className="text-muted py-12 text-center rounded-2xl border border-dashed border-violet-500/25">
          Nincs találat ezekkel a szűrőkkel. Próbálj más kategóriát, vagy add fel a saját tárgyadat.
        </p>
      ) : (
        <ul className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {listings.map((l) => (
            <li key={l.id}>
              <AuctionListingCard listing={l} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}