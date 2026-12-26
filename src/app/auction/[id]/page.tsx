import { notFound } from 'next/navigation'
import { getAuctionListingPublic, getViewerAutoBidMax } from '@/lib/auction-service'
import { getServerSession, resolveSessionUserId } from '@/lib/auth'
import { getServerLocale } from '@/lib/server-locale'
import { getLocalizedAuctionListingFields } from '@/lib/auction-listing-translate'
import { getTranslations, t } from '@/i18n/translations'
import { LOCALE_LABELS, isValidLocale, type Locale } from '@/i18n/locales'
import { AuctionListingTranslationBanner } from '@/components/auction/AuctionListingTranslationBanner'
import { AuctionFixedPriceBuyPanel } from '@/components/auction/AuctionFixedPriceBuyPanel'
import { AuctionListingBidLive } from '@/components/auction/AuctionListingBidLive'
import { AuctionListingLiveProvider } from '@/components/auction/AuctionListingLiveProvider'
import { AuctionListingTitle } from '@/components/auction/AuctionListingTitle'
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
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }

export default async function AuctionDetailPage({ params, searchParams }: Props) {
  const { id } = await params
  const listing = await getAuctionListingPublic(id)
  if (!listing) notFound()

  const locale = await getServerLocale()
  const localized = await getLocalizedAuctionListingFields(
    {
      id: listing.id,
      title: listing.originalTitle,
      description: listing.originalDescription,
      sourceLocale: listing.sourceLocale,
    },
    locale
  )
  const { view } = await searchParams
  const forceOriginal = view === 'original'
  const displayTitle = forceOriginal || !localized.translated ? listing.originalTitle : localized.title
  const displayDescription =
    forceOriginal || !localized.translated ? listing.originalDescription : localized.description
  const showingTranslation = localized.translated && !forceOriginal

  const dict = getTranslations(locale)
  const sourceLabel = isValidLocale(listing.sourceLocale)
    ? LOCALE_LABELS[listing.sourceLocale as Locale]
    : listing.sourceLocale

  const session = await getServerSession()
  const viewerUserId = session ? await resolveSessionUserId(session) : null
  const isOwnListing = Boolean(viewerUserId && viewerUserId === listing.sellerUserId)
  const highBidderUserId = listing.bids[0]?.bidderUserId ?? null
  const viewerAutoBidMaxHuf =
    viewerUserId && !isOwnListing ? await getViewerAutoBidMax(listing.id, viewerUserId) : null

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
    <AuctionListingLiveProvider listingId={listing.id} initialLive={initialLive}>
    <div className="max-w-3xl space-y-6">
      {gallery.length > 0 && <ProductImageGallery images={gallery} alt={displayTitle} />}
      <AuctionListingTitle title={displayTitle} showClock={!isFixed} />
      {showingTranslation && (
        <AuctionListingTranslationBanner
          listingId={listing.id}
          showingTranslation
          disclaimer={t(dict, 'auction.listing.autoTranslationDisclaimer')}
          viewOriginalLabel={t(dict, 'auction.listing.viewOriginal', { language: sourceLabel })}
          viewTranslationLabel={t(dict, 'auction.listing.viewTranslation')}
        />
      )}
      {localized.translated && forceOriginal && (
        <AuctionListingTranslationBanner
          listingId={listing.id}
          showingTranslation={false}
          disclaimer=""
          viewOriginalLabel=""
          viewTranslationLabel={t(dict, 'auction.listing.viewTranslation')}
        />
      )}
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
      <p className="text-muted whitespace-pre-wrap">{displayDescription || '—'}</p>
      <AuctionListingShippingSummary
        shippingOptions={listing.shippingOptions}
        listingCurrency={listing.currency}
      />
      {isFixed ? (
        <AuctionFixedPriceBuyPanel
          listingId={listing.id}
          priceHuf={listing.startPriceHuf}
          currency={listing.currency}
          status={listing.status}
        />
      ) : (
        <AuctionListingBidLive
          isOwnListing={isOwnListing}
          viewerUserId={viewerUserId}
        />
      )}
      <MarketplaceDisputeForm listingId={listing.id} />
      {!isFixed && (
        <AuctionListingBidHistory bids={listing.bids} listingCurrency={listing.currency} />
      )}
    </div>
    </AuctionListingLiveProvider>
  )
}