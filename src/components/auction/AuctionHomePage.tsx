import Link from 'next/link'
import { fetchAuctionListingCards } from '@/lib/auction-catalog'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'
import { AuctionCategoryStrip } from '@/components/auction/AuctionCategoryStrip'

export async function AuctionHomePage() {
  const [endingSoon, newest, popular, official, userListings, lowStart] = await Promise.all([
    fetchAuctionListingCards({ endingWithinHours: 24, limit: 8 }),
    fetchAuctionListingCards({ orderBy: 'createdAt', limit: 8 }),
    fetchAuctionListingCards({ orderBy: 'bids', limit: 8 }),
    fetchAuctionListingCards({ listingKind: 'official', limit: 6 }),
    fetchAuctionListingCards({ listingKind: 'user', limit: 8 }),
    fetchAuctionListingCards({ limit: 24 }),
  ])

  const lowStartFiltered = lowStart.filter((l) => l.startPriceHuf <= 5000).slice(0, 8)

  const hasAny =
    endingSoon.length + newest.length + popular.length + official.length + userListings.length > 0

  return (
    <div className="space-y-10 pb-4">
      <section className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-900/90 via-indigo-950/80 to-slate-950 px-6 py-10 sm:py-14 dark:from-violet-950 dark:via-[var(--card-bg)] dark:to-black/50">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-violet-500/20 blur-3xl pointer-events-none" />
        <p className="text-violet-200 text-xs sm:text-sm font-semibold tracking-[0.2em] uppercase mb-3">
          Gulumen Auction
        </p>
        <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-white max-w-2xl leading-tight">
          A következő nagy fogás rád vár!
        </h1>
        <p className="text-violet-100/90 mt-4 max-w-xl text-sm sm:text-base leading-relaxed">
          Fedezd fel a különleges ajánlatokat, licitálj kedvező áron, vagy értékesítsd saját termékeidet egyszerűen.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/auction/search"
            className="rounded-2xl bg-white text-violet-900 px-6 py-3 text-sm font-bold hover:bg-violet-50 shadow-lg shadow-violet-900/30 transition-colors"
          >
            Aukciók böngészése
          </Link>
          <Link
            href="/auction/create"
            className="rounded-2xl border-2 border-white/40 text-white px-6 py-3 text-sm font-semibold hover:bg-white/10 transition-colors"
          >
            Eladok valamit
          </Link>
        </div>
      </section>

      <AuctionCategoryStrip />

      {!hasAny ? (
        <EmptyAuctionHome />
      ) : (
        <>
          <Section title="Hamarosan lejár" listings={endingSoon} href="/auction/search?sort=ending" />
          <Section title="Legújabb aukciók" listings={newest} href="/auction/search?sort=new" />
          <Section title="Legtöbb licit" listings={popular} href="/auction/search?sort=popular" />
          <Section title="Gulumen válogatás" listings={official} />
          <Section title="Közösségi aukciók" listings={userListings} />
          {lowStartFiltered.length > 0 && (
            <Section title="Barátságos kikiáltási ár" listings={lowStartFiltered} />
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
      <Link href="/auction/create" className="inline-flex rounded-xl bg-violet-600 px-6 py-3 text-white font-semibold">
        Első aukció feladása
      </Link>
    </section>
  )
}