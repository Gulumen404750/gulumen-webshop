import Link from 'next/link'
import { getAuctionListingsPublic } from '@/lib/auction-service'

export const revalidate = 30

export default async function AuctionBrowsePage() {
  const listings = await getAuctionListingsPublic({ status: 'active', limit: 48 })

  return (
    <div>
      <h1 className="font-heading text-2xl font-bold text-foreground mb-2">Gulumen Aukció</h1>
      <p className="text-muted text-sm mb-8">
        A fix áras shop kínálattól elkülönített piactér.{' '}
        <Link href="/shop" className="text-accent underline">
          Vissza a webshophoz
        </Link>
      </p>
      {listings.length === 0 ? (
        <p className="text-muted py-12 text-center">Jelenleg nincs aktív aukció.</p>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((l) => (
            <li key={l.id}>
              <Link
                href={`/auction/${l.id}`}
                className="block rounded-xl border border-[var(--border)] p-4 hover:border-accent transition-colors"
              >
                <h2 className="font-semibold text-foreground line-clamp-2">{l.title}</h2>
                <p className="text-sm text-muted mt-2">
                  Aktuális licit: {l.currentPriceHuf.toLocaleString('hu-HU')} Ft
                </p>
                <p className="text-xs text-muted mt-1">
                  Lejár: {new Date(l.endsAt).toLocaleString('hu-HU')}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}