import { notFound } from 'next/navigation'
import { getAuctionListingPublic } from '@/lib/auction-service'
import { AuctionBidPanel } from '@/components/AuctionBidPanel'
import { SellerRatingForm } from '@/components/SellerRatingForm'
import { MarketplaceDisputeForm } from '@/components/MarketplaceDisputeForm'

type Props = { params: { id: string } }

export default async function AuctionDetailPage({ params }: Props) {
  const listing = await getAuctionListingPublic(params.id)
  if (!listing) notFound()

  return (
    <div className="max-w-3xl">
      <h1 className="font-heading text-2xl font-bold text-foreground mb-4">{listing.title}</h1>
      <p className="text-muted whitespace-pre-wrap mb-6">{listing.description || '—'}</p>
      <dl className="grid grid-cols-2 gap-3 text-sm mb-8">
        <ButtonStat label="Aktuális ár" value={`${listing.currentPriceHuf.toLocaleString('hu-HU')} Ft`} />
        <ButtonStat label="Licitlépcső" value={`${listing.bidIncrementHuf ?? 'auto'} Ft`} />
        <ButtonStat label="Lejár" value={new Date(listing.endsAt).toLocaleString('hu-HU')} />
        <ButtonStat label="Licitok" value={String(listing.bidCount)} />
      </dl>
      <AuctionBidPanel listingId={listing.id} currentPriceHuf={listing.currentPriceHuf} />
      <MarketplaceDisputeForm listingId={listing.id} />
      <SellerRatingForm listingId={listing.id} />
      {listing.bids.length > 0 && (
        <section className="mt-10">
          <h2 className="font-semibold mb-3">Licit előzmények</h2>
          <ul className="space-y-2 text-sm text-muted">
            {listing.bids.map((b, i) => (
              <li key={i}>
                {b.amountHuf.toLocaleString('hu-HU')} Ft – {new Date(b.createdAt).toLocaleString('hu-HU')}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function ButtonStat({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </>
  )
}