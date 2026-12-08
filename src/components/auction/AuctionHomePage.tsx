import Link from 'next/link'
import { fetchAuctionListingCards } from '@/lib/auction-catalog'
import { dedupeHomepageSections } from '@/lib/auction-home-dedup'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'
import { AuctionCategoryStrip } from '@/components/auction/AuctionCategoryStrip'
import { AuctionHero } from '@/components/auction/AuctionHero'
import { getServerLocale } from '@/lib/server-locale'

export async function AuctionHomePage() {
  const locale = await getServerLocale()
  const card = { locale }
  const [endingSoon, newest, popular, official, userListings, lowStart] = await Promise.all([
    fetchAuctionListingCards({ ...card, endingWithinHours: 24, limit: 12 }),
    fetchAuctionListingCards({ ...card, orderBy: 'createdAt', limit: 12 }),
    fetchAuctionListingCards({ ...card, orderBy: 'bids', minBidCount: 1, limit: 12 }),
    fetchAuctionListingCards({ ...card, listingKind: 'official', limit: 8 }),
    fetchAuctionListingCards({ ...card, listingKind: 'user', limit: 12 }),
    fetchAuctionListingCards({ ...card, limit: 24 }),
  ])

  const lowStartFiltered = lowStart.filter((l) => l.startPriceHuf <= 5000).slice(0, 12)

  const sections = dedupeHomepageSections([
    { key: 'ending', listings: endingSoon },
    { key: 'new', listings: newest },
    { key: 'popular', listings: popular },
    { key: 'official', listings: official },
    { key: 'user', listings: userListings },
    { key: 'lowStart', listings: lowStartFiltered },
  ]).map((section) => ({
    ...section,
    listings: section.listings.slice(0, section.key === 'official' ? 6 : 8),
  }))

  const endingSoonUnique = sections.find((s) => s.key === 'ending')!.listings
  const newestUnique = sections.find((s) => s.key === 'new')!.listings
  const popularUnique = sections.find((s) => s.key === 'popular')!.listings
  const officialUnique = sections.find((s) => s.key === 'official')!.listings
  const userListingsUnique = sections.find((s) => s.key === 'user')!.listings
  const lowStartUnique = sections.find((s) => s.key === 'lowStart')!.listings

  const hasAny =
    endingSoonUnique.length +
      newestUnique.length +
      popularUnique.length +
      officialUnique.length +
      userListingsUnique.length >
    0

  return (
    <div className="space-y-10 pb-4">
      <AuctionHero />

      <AuctionCategoryStrip />

      {!hasAny ? (
        <EmptyAuctionHome />
      ) : (
        <>
          <Section title="Hamarosan lejár" listings={endingSoonUnique} href="/auction/search?sort=ending" />
          <Section title="Legújabb aukciók" listings={newestUnique} href="/auction/search?sort=new" />
          <Section title="Legtöbb licit" listings={popularUnique} href="/auction/search?sort=popular" />
          <Section title="Gulumen válogatás" listings={officialUnique} />
          <Section title="Közösségi aukciók" listings={userListingsUnique} />
          {lowStartUnique.length > 0 && (
            <Section title="Barátságos kikiáltási ár" listings={lowStartUnique} />
          )}
        </>
      )}
    </div>
  )
}

function Section({
  title,
  listings,
  href,
}: {
  title: string
  listings: Awaited<ReturnType<typeof fetchAuctionListingCards>>
  href?: string
}) {
  if (listings.length === 0) return null
  return (
    <section>
      <div className="flex justify-between items-center mb-4">
        <h2 className="font-heading text-lg sm:text-xl font-bold">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-violet-500 hover:underline whitespace-nowrap">
            Összes →
          </Link>
        )}
      </div>
      <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {listings.map((l) => (
          <li key={l.id}>
            <AuctionListingCard listing={l} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function EmptyAuctionHome() {
  return (
    <section className="rounded-2xl border border-dashed border-violet-500/30 p-10 sm:p-12 text-center bg-[var(--card-bg)]">
      <h2 className="font-heading text-xl font-semibold mb-2">Most indul a piactér</h2>
      <p className="text-muted text-sm mb-6 max-w-md mx-auto">
        Még nincs aktív aukció – légy között az első eladók, és tölts fel egy terméket percek alatt.
      </p>
      <Link href="/auction/create?new=1" className="inline-flex rounded-xl bg-violet-600 px-6 py-3 text-white font-semibold">
        Első aukció feladása
      </Link>
    </section>
  )
}