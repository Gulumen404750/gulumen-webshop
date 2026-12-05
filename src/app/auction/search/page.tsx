import { Suspense } from 'react'
import { searchAuctionListingCards, fetchAuctionListingCards } from '@/lib/auction-catalog'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'
import { AuctionSearchToolbar } from '@/components/auction/AuctionSearchToolbar'
import { AuctionCategoryStrip } from '@/components/auction/AuctionCategoryStrip'
import { getServerLocale } from '@/lib/server-locale'

type Props = { searchParams: { q?: string; sort?: string; category?: string } }

export default async function AuctionSearchPage({ searchParams }: Props) {
  const locale = getServerLocale()
  const q = searchParams.q?.trim() ?? ''
  const sort = searchParams.sort ?? ''

  let listings =
    q.length > 0
      ? await searchAuctionListingCards(q, 24, locale)
      : await fetchAuctionListingCards({ limit: 24, locale })

  if (sort === 'ending') {
    listings = await fetchAuctionListingCards({ endingWithinHours: 48, limit: 24, locale })
  } else if (sort === 'new') {
    listings = await fetchAuctionListingCards({ orderBy: 'createdAt', limit: 24, locale })
  } else if (sort === 'popular') {
    listings = await fetchAuctionListingCards({ orderBy: 'bids', limit: 24, locale })
  }

  if (searchParams.category) {
    const cat = searchParams.category.toLowerCase()
    listings = listings.filter(
      (l) =>
        l.title.toLowerCase().includes(cat) ||
        (l.brand?.toLowerCase().includes(cat) ?? false) ||
        (l.category?.toLowerCase().includes(cat) ?? false)
    )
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