import { notFound } from 'next/navigation'
import { getAuctionListingPublic, getViewerAutoBidMax } from '@/lib/auction-service'
import { getServerSession, resolveSessionUserId } from '@/lib/auth'
import { getServerLocale } from '@/lib/server-locale'
import { getTranslations, t } from '@/i18n/translations'
import { AuctionFixedPriceBuyPanel } from '@/components/auction/AuctionFixedPriceBuyPanel'
import { AuctionListingBidLive } from '@/components/auction/AuctionListingBidLive'
import Link from 'next/link'
import { AuctionSellerMessageButton } from '@/components/auction/AuctionSellerMessageButton'
import { MarketplaceDisputeForm } from '@/components/MarketplaceDisputeForm'
import { ProductImageGallery } from '@/components/ProductImageGallery'
import { AuctionListingBidHistory } from '@/components/auction/AuctionListingBidHistory'
import { AuctionListingShippingSummary } from '@/components/auction/AuctionListingShippingSummary'
import { buildProductGallery } from '@/lib/product-images'
import {
  buildAuctionListingLivePublic,
  buildAuctionListingLiveViewer,
} from '@/lib/auction-listing-live'
type Props = { params: { id: string } }

export default async function AuctionDetailPage({ params }: Props) {
  const listing = await getAuctionListingPublic(params.id)
  if (!listing) notFound()

  const session = await getServerSession()
  const viewerUserId = session ? await resolveSessionUserId(session) : null
  const isOwnListing = Boolean(viewerUserId && viewerUserId === listing.sellerUserId)
  const highBidderUserId = listing.bids[0]?.bidderUserId ?? null
  const viewerAutoBidMaxHuf =
    viewerUserId && !isOwnListing ? await getViewerAutoBidMax(listing.id, viewerUserId) : null

  const locale = getServerLocale()
  const dict = getTranslations(locale)
  const gallery = buildProductGallery(listing.coverImage, listing.images)
  const isFixed = listing.saleMode === 'fixed_price'

  const initialLive = {
    ...buildAuctionListingLivePublic({
      listingId: listing.id,
      version: listing.version,
      status: listing.status,
      startPriceHuf: listing.startPriceHuf,
      currentPriceHuf: listing.currentPriceHuf,
      bidCount: listing.bidCount,
      bidIncrementHuf: listing.bidIncrementHuf,
      listingCreatedAt: listing.listingCreatedAt,
      currency: listing.currency,
      endsAt: listing.endsAt,
    }),
    viewer:
      viewerUserId && !isOwnListing
        ? buildAuctionListingLiveViewer({
            viewerUserId,
            highBidderUserId,
            bidCount: listing.bidCount,
            viewerHasBid: listing.bids.some((b) => b.bidderUserId === viewerUserId),
            viewerHasAutoBid: viewerAutoBidMaxHuf != null,
            viewerAutoBidMaxHuf: viewerAutoBidMaxHuf,
          })
        : null,
  }

  return (
    <div className="max-w-3xl space-y-6">
      {gallery.length > 0 && <ProductImageGallery images={gallery} alt={listing.title} />}
      <h1 className="font-heading text-2xl font-bold text-foreground">{listing.title}</h1>
      <p className="text-sm text-muted">
        Eladó:{' '}
        <Link
          href={`/auction/seller/${listing.sellerProfileId}`}
          className="font-medium text-violet-700 underline underline-offset-2 dark:text-violet-300"
        >
          {listing.sellerDisplayName}
        </Link>
      </p>
      <AuctionSellerMessageButton
        sellerProfileId={listing.sellerProfileId}
        sellerUserId={listing.sellerUserId}
        viewerUserId={viewerUserId}
        contextListingId={listing.id}
        label={t(dict, 'auction.sellerProfile.messageSeller')}
        unavailableMessage={t(dict, 'auction.sellerProfile.messagingUnavailable')}
      />
      <p className="text-muted whitespace-pre-wrap">{listing.description || '—'}</p>
      <AuctionListingShippingSummary
        shippingOptions={listing.shippingOptions}
        listingCurrency={listing.currency}
      />
      {isFixed ? (
        <AuctionFixedPriceBuyPanel
          listingId={listing.id}
          priceHuf={listing.startPriceHuf}
          status={listing.status}
        />
      ) : (
        <AuctionListingBidLive
          listingId={listing.id}
          initialLive={initialLive}
          isOwnListing={isOwnListing}
          viewerUserId={viewerUserId}
        />
      )}
      <MarketplaceDisputeForm listingId={listing.id} />
      {!isFixed && (
        <AuctionListingBidHistory bids={listing.bids} listingCurrency={listing.currency} />
      )}
    </div>
  )
}