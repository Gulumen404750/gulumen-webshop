import { notFound } from 'next/navigation'
import { getPublicSellerProfile } from '@/lib/auction-seller-public'
import { listViewerRatingEligibleOrdersForSeller } from '@/lib/auction-seller-profile-buyer'
import { getServerSession, resolveSessionUserId } from '@/lib/auth'
import { getServerLocale } from '@/lib/server-locale'
import { getTranslations, t } from '@/i18n/translations'
import { AuctionSellerMessageButton } from '@/components/auction/AuctionSellerMessageButton'
import { AuctionSellerProfileRatingPanel } from '@/components/auction/AuctionSellerProfileRatingPanel'
import Link from 'next/link'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'

type Props = { params: { profileId: string } }

function starRow(stars: number): string {
  return '★'.repeat(Math.min(5, Math.max(0, Math.round(stars)))).padEnd(5, '☆')
}

export default async function AuctionSellerPublicPage({ params }: Props) {
  const profile = await getPublicSellerProfile(params.profileId)
  if (!profile) notFound()

  const locale = getServerLocale()
  const dict = getTranslations(locale)
  const session = await getServerSession()
  const viewerUserId = session ? await resolveSessionUserId(session) : null
  const memberSince = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).format(
    profile.createdAt
  )

  const rateableOrders =
    viewerUserId && viewerUserId !== profile.userId
      ? await listViewerRatingEligibleOrdersForSeller(viewerUserId, profile.id)
      : []

  const isOwnProfile = Boolean(viewerUserId && viewerUserId === profile.userId)

  return (
    <div className="max-w-3xl space-y-8 pb-12">
      <header className="space-y-4">
        <div className="space-y-2">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold">{profile.displayName}</h1>
          {profile.verified && (
            <p className="text-xs font-medium text-green-700">{t(dict, 'auction.sellerProfile.verified')}</p>
          )}
          <dl className="text-sm text-muted space-y-1">
            <div>
              <dt className="sr-only">{t(dict, 'auction.sellerProfile.memberSince')}</dt>
              <dd>
                {t(dict, 'auction.sellerProfile.memberSince', { date: memberSince })}
              </dd>
            </div>
            <div>
              <dt className="sr-only">{t(dict, 'auction.sellerProfile.completedSales')}</dt>
              <dd>
                {t(dict, 'auction.sellerProfile.completedSales', {
                  count: profile.completedSalesCount,
                })}
              </dd>
            </div>
            <div>
              <dt className="sr-only">{t(dict, 'auction.sellerProfile.ratingsSummary')}</dt>
              <dd>
                {profile.ratingCount > 0 && profile.averageStars != null ? (
                  <>
                    {t(dict, 'auction.sellerProfile.ratingsSummary', {
                      average: profile.averageStars.toFixed(1),
                      count: profile.ratingCount,
                    })}{' '}
                    <span className="text-amber-600" aria-hidden>
                      {starRow(profile.averageStars)}
                    </span>
                  </>
                ) : (
                  t(dict, 'auction.sellerProfile.noRatingsYet')
                )}
              </dd>
            </div>
          </dl>
        </div>
        {!isOwnProfile && (
          <AuctionSellerMessageButton
            sellerProfileId={profile.id}
            sellerUserId={profile.userId}
            viewerUserId={viewerUserId}
            prominent
            label={t(dict, 'auction.sellerProfile.messageSeller')}
            unavailableMessage={t(dict, 'auction.sellerProfile.messagingUnavailable')}
          />
        )}
      </header>

      {rateableOrders.length > 0 && viewerUserId && (
        <section className="space-y-3">
          <h2 className="font-semibold text-lg">{t(dict, 'auction.sellerProfile.rateSellerTitle')}</h2>
          <AuctionSellerProfileRatingPanel
            orders={rateableOrders}
            viewerUserId={viewerUserId}
            orderLabelPrefix={t(dict, 'auction.sellerProfile.ratingForOrder')}
          />
        </section>
      )}

      <section>
        <h2 className="font-semibold text-lg mb-3">{t(dict, 'auction.sellerProfile.activeListings')}</h2>
        {profile.listings.length === 0 ? (
          <p className="text-sm text-muted">{t(dict, 'auction.sellerProfile.noActiveListings')}</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {profile.listings.map((l) => (
              <li key={l.id}>
                <Link href={`/auction/${l.id}`}>
                  <AuctionListingCard
                    showSellerMeta={false}
                    listing={{
                      id: l.id,
                      title: l.title,
                      coverImage: l.coverImage,
                      images: l.coverImage ? [l.coverImage] : [],
                      brand: null,
                      size: null,
                      conditionLabel: null,
                      currentPriceHuf: l.currentPriceHuf,
                      startPriceHuf: l.startPriceHuf,
                      bidIncrementHuf: null,
                      buyNowPriceHuf: null,
                      endsAt: typeof l.endsAt === 'string' ? l.endsAt : l.endsAt.toISOString(),
                      bidCount: 0,
                      saleMode: l.saleMode === 'fixed_price' ? 'fixed_price' : 'auction',
                      listingKind: 'user',
                      sellerProfileId: profile.id,
                      sellerName: profile.displayName,
                      sellerRatingAvg: profile.averageStars,
                      category: null,
                    }}
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-semibold text-lg mb-3">{t(dict, 'auction.sellerProfile.buyerReviewsTitle')}</h2>
        {profile.ratings.length === 0 ? (
          <p className="text-sm text-muted">{t(dict, 'auction.sellerProfile.noRatingsYet')}</p>
        ) : (
          <ul className="space-y-3">
            {profile.ratings.map((r) => (
              <li key={r.id} className="rounded-xl border border-[var(--border)] p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold text-amber-600" aria-label={`${r.stars} / 5`}>
                    {starRow(r.stars)}
                  </span>
                  <time className="text-xs text-muted" dateTime={r.createdAt.toISOString()}>
                    {new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(r.createdAt)}
                  </time>
                </div>
                {r.comment?.trim() && (
                  <p className="mt-2 whitespace-pre-wrap text-foreground">{r.comment}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}