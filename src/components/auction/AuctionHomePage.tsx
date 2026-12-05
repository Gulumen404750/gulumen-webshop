import Link from 'next/link'
import { fetchAuctionListingCards } from '@/lib/auction-catalog'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'

export async function AuctionHomePage() {
  const [endingSoon, newest, popular, official, userListings, lowStart] = await Promise.all([
    fetchAuctionListingCards({ endingWithinHours: 24, limit: 8 }),
    fetchAuctionListingCards({ orderBy: 'createdAt', limit: 8 }),
    fetchAuctionListingCards({ orderBy: 'bids', limit: 8 }),
    fetchAuctionListingCards({ listingKind: 'official', limit: 6 }),
    fetchAuctionListingCards({ listingKind: 'user', limit: 8 }),
    fetchAuctionListingCards({ limit: 24 }),
  ])

  const lowStartFiltered = lowStart
    .filter((l) => l.startPriceHuf <= 5000)
    .slice(0, 8)

  const hasAny =
    endingSoon.length +
      newest.length +
      popular.length +
      official.length +
      userListings.length >
    0

  return (
    <div className="space-y-12">
      <section className="relative overflow-hidden rounded-3xl border border-violet-500/25 bg-gradient-to-br from-violet-950/80 via-[var(--card-bg)] to-black/40 px-6 py-12 sm:py-16">
        <p className="text-violet-300 text-sm font-semibold tracking-widest uppercase mb-2">Gulumen Auction</p>
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-foreground max-w-2xl">
          Modern piactér – licitálj biztonságosan, vásárolj elkülönített fizetéssel.
        </h1>
        <p className="text-muted mt-4 max-w-xl text-sm sm:text-base">
          Nem a webshop kosara. Saját fejléc, saját folyamat. Válts vissza a Gulumen Shopba bármikor.
        </p>
        <AuctionHeroCta />
      </section>

      {!hasAny ? (
        <EmptyAuctionHome />
      ) : (
        <>
          <Section title="Hamarosan lejár" listings={endingSoon} href="/auction/search?sort=ending" />
          <Section title="Legújabb aukciók" listings={newest} href="/auction/search?sort=new" />
          <Section title="Legtöbb licit" listings={popular} href="/auction/search?sort=popular" />
          <Section title="Gulumen saját aukciók" listings={official} />
          <Section title="Felhasználói aukciók" listings={userListings} />
          {lowStartFiltered.length > 0 && (
            <Section title="Alacsony kikiáltási ár" listings={lowStartFiltered} />
          )}
        </>
      )}

      <section>
        <h2 className="font-heading text-xl font-bold mb-4">Kategóriák</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {['Ruházat', 'Cipő', 'Elektronika', 'Otthon'].map((cat) => (
            <Link
              key={cat}
              href={`/auction/search?category=${encodeURIComponent(cat)}`}
              className="rounded-2xl border border-violet-500/20 p-6 text-center font-medium hover:bg-violet-500/10 transition-colors"
            >
              {cat}
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

function AuctionHeroCta() {
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      <Link
        href="/auction/create"
        className="rounded-2xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-500"
      >
        Termék eladása
      </Link>
      <Link
        href="/auction/search"
        className="rounded-2xl border border-violet-400/40 px-6 py-3 text-sm font-semibold text-violet-200 hover:bg-violet-500/10"
      >
        Böngészés
      </Link>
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
        <h2 className="font-heading text-xl font-bold">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-violet-400 hover:underline">
            Összes →
          </Link>
        )}
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
    <section className="rounded-2xl border border-dashed border-violet-500/30 p-12 text-center">
      <h2 className="font-heading text-xl font-semibold mb-2">Még nincs aktív aukció</h2>
      <p className="text-muted text-sm mb-6 max-w-md mx-auto">
        Nincs hamis aktivitás – amint felkerül az első valódi hirdetés, itt megjelenik. Legyél te az első eladó!
      </p>
      <Link href="/auction/create" className="inline-flex rounded-xl bg-violet-600 px-6 py-3 text-white font-semibold">
        Első aukció feladása
      </Link>
    </section>
  )
}