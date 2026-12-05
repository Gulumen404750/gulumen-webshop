import Link from 'next/link'
import { getAuctionListingsPublic } from '@/lib/auction-service'

export default async function AuctionCategoriesPage() {
  const [active, ended, sold] = await Promise.all([
    getAuctionListingsPublic({ status: 'active', limit: 12 }),
    getAuctionListingsPublic({ status: 'ended', limit: 12 }),
    getAuctionListingsPublic({ status: 'sold', limit: 12 }),
  ])

  return (
    <div>
      <h1 className="font-heading text-2xl font-bold mb-6">Aukció kategóriák / állapot</h1>
      <CategoryBlock title="Aktív" listings={active} />
      <CategoryBlock title="Lezárt" listings={ended} />
      <CategoryBlock title="Eladva" listings={sold} />
    </div>
  )
}

function CategoryBlock({
  title,
  listings,
}: {
  title: string
  listings: Awaited<ReturnType<typeof getAuctionListingsPublic>>
}) {
  return (
    <section className="mb-8">
      <h2 className="font-semibold mb-3">{title}</h2>
      {listings.length === 0 ? (
        <p className="text-sm text-muted">Nincs tétel.</p>
      ) : (
        <ul className="grid sm:grid-cols-2 gap-3">
          {listings.map((l) => (
            <li key={l.id}>
              <Link href={`/auction/${l.id}`} className="text-sm text-accent underline">
                {l.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}