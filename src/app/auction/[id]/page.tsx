import { notFound } from 'next/navigation'
import { getAuctionListingPublic } from '@/lib/auction-service'
import { getServerSession, resolveSessionUserId } from '@/lib/auth'
import { AuctionBidPanel } from '@/components/AuctionBidPanel'
import { AuctionFixedPriceBuyPanel } from '@/components/auction/AuctionFixedPriceBuyPanel'
import { SellerRatingForm } from '@/components/SellerRatingForm'
import { MarketplaceDisputeForm } from '@/components/MarketplaceDisputeForm'
import { ProductImageGallery } from '@/components/ProductImageGallery'
import { AuctionListingShippingSummary } from '@/components/auction/AuctionListingShippingSummary'
import { buildProductGallery } from '@/lib/product-images'
import { minimumNextBidHuf } from '@/lib/auction-increment'

type Props = { params: { id: string } }

export default async function AuctionDetailPage({ params }: Props) {
  const listing = await getAuctionListingPublic(params.id)
  if (!listing) notFound()

  const session = await getServerSession()
  const viewerUserId = session ? await resolveSessionUserId(session) : null
  const isOwnListing = Boolean(viewerUserId && viewerUserId === listing.sellerUserId)

  const gallery = buildProductGallery(listing.coverImage, listing.images)
  const isFixed = listing.saleMode === 'fixed_price'
  const hasBids = listing.bidCount > 0
  const displayPrice = isFixed
    ? listing.startPriceHuf
    : hasBids
      ? listing.currentPriceHuf
      : listing.startPriceHuf

  return (
    <div className="max-w-3xl space-y-6">
      {gallery.length > 0 && <ProductImageGallery images={gallery} alt={listing.title} />}
      <h1 className="font-heading text-2xl font-bold text-foreground">{listing.title}</h1>
      <p className="text-muted whitespace-pre-wrap">{listing.description || '—'}</p>
      <AuctionListingShippingSummary shippingOptions={listing.shippingOptions} />
      {isFixed ? (
        <AuctionFixedPriceBuyPanel
          listingId={listing.id}
          priceHuf={listing.startPriceHuf}
          status={listing.status}
        />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <ButtonStat
              label="Kikiáltási / aktuális ár"
              value={`${displayPrice.toLocaleString('hu-HU')} Ft`}
            />
            <ButtonStat
              label="Következő licit minimum"
              value={`${minimumNextBidHuf(
                listing.currentPriceHuf,
                listing.startPriceHuf,
                hasBids,
                listing.bidIncrementHuf
              ).toLocaleString('hu-HU')} Ft`}
            />
            <ButtonStat label="Licitlépcső" value={`${listing.bidIncrementHuf ?? 'auto'} Ft`} />
            <ButtonStat label="Lejár" value={new Date(listing.endsAt).toLocaleString('hu-HU')} />
            <ButtonStat label="Licitok" value={String(listing.bidCount)} />
          </dl>
          <AuctionBidPanel
            listingId={listing.id}
            startPriceHuf={listing.startPriceHuf}
            currentPriceHuf={listing.currentPriceHuf}
            bidIncrementHuf={listing.bidIncrementHuf}
            bidCount={listing.bidCount}
            currency={listing.currency}
            isOwnListing={isOwnListing}
          />
        </>
      )}
      <MarketplaceDisputeForm listingId={listing.id} />
      <SellerRatingForm listingId={listing.id} />
      {!isFixed && listing.bids.length > 0 && (
        <section className="mt-4">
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