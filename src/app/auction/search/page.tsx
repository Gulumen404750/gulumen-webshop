import { searchAuctionListingCards, fetchAuctionListingCards } from '@/lib/auction-catalog'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'

type Props = { searchParams: { q?: string; sort?: string; category?: string } }

export default async function AuctionSearchPage({ searchParams }: Props) {
  const q = searchParams.q?.trim() ?? ''
  const sort = searchParams.sort ?? ''

  let listings =
    q.length > 0 ? await searchAuctionListingCards(q) : await fetchAuctionListingCards({ limit: 24 })

  if (sort === 'ending') {
    listings = await fetchAuctionListingCards({ endingWithinHours: 48, limit: 24 })
  } else if (sort === 'new') {
    listings = await fetchAuctionListingCards({ orderBy: 'createdAt', limit: 24 })
  } else if (sort === 'popular') {
    listings = await fetchAuctionListingCards({ orderBy: 'bids', limit: 24 })
  }

  if (searchParams.category) {
    const cat = searchParams.category.toLowerCase()
    listings = listings.filter(
      (l) => l.title.toLowerCase().includes(cat) || (l.brand?.toLowerCase().includes(cat) ?? false)
    )
  }

  return (
    <div>
      <h1 className="font-heading text-2xl font-bold mb-2">Aukciós keresés</h1>
      {q && <p className="text-muted text-sm mb-6">Találatok: „{q}”</p>}
      {listings.length === 0 ? (
        <p className="text-muted py-12 text-center">Nincs találat. Próbálj más kulcsszót, vagy adj fel aukciót.</p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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