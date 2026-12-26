import { notFound } from 'next/navigation'
import { getPublicSellerProfile } from '@/lib/auction-seller-public'
import { listViewerRatingEligibleOrdersForSeller } from '@/lib/auction-seller-profile-buyer'
import { getServerSession, resolveSessionUserId } from '@/lib/auth'
import { getServerLocale } from '@/lib/server-locale'
import { getTranslations, t } from '@/i18n/translations'
import { AuctionSellerMessageButton } from '@/components/auction/AuctionSellerMessageButton'
import { AuctionSellerProfileRatingPanel } from '@/components/auction/AuctionSellerProfileRatingPanel'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'
import { CalendarDays, ShoppingBag, Star } from 'lucide-react'

type Props = { params: Promise<{ profileId: string }> }

function starRow(stars: number): string {
  return '★'.repeat(Math.min(5, Math.max(0, Math.round(stars)))).padEnd(5, '☆')
}

function sellerMonogram(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('hu-HU')
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toLocaleUpperCase('hu-HU')
}

export default async function AuctionSellerPublicPage({ params }: Props) {
  const { profileId } = await params
  const profile = await getPublicSellerProfile(profileId)
  if (!profile) notFound()

  const locale = await getServerLocale()
  const dict = getTranslations(locale)
  const session = await getServerSession()
  const viewerUserId = session ? await resolveSessionUserId(session) : null
  const memberSince = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).format(
    profile.createdAt
  )
  const listingCount = profile.listings.length
  const monogram = sellerMonogram(profile.displayName)

  const rateableOrders =
    viewerUserId && viewerUserId !== profile.userId
      ? await listViewerRatingEligibleOrdersForSeller(viewerUserId, profile.id)
      : []

  const isOwnProfile = Boolean(viewerUserId && viewerUserId === profile.userId)
  const averageStars = profile.averageStars
  const hasRatings = profile.ratingCount > 0 && averageStars != null

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-12">
      <header className="relative overflow-hidden rounded-3xl border border-violet-300/40 bg-gradient-to-br from-violet-700 via-violet-600 to-fuchsia-500 text-white shadow-lg shadow-violet-900/15 dark:border-violet-400/20 dark:from-violet-950 dark:via-violet-900 dark:to-fuchsia-950 dark:shadow-black/40">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/15 blur-3xl dark:bg-fuchsia-400/10" aria-hidden />
        <div className="pointer-events-none absolute -bottom-16 left-8 h-40 w-40 rounded-full bg-fuchsia-200/20 blur-2xl dark:bg-violet-300/10" aria-hidden />
        <div className="relative flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/80 bg-white/15 text-2xl font-bold tracking-wide shadow-md sm:h-24 sm:w-24">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden>{monogram}</span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-4">
            <div className="space-y-1">
              <h1 className="font-heading text-3xl font-bold leading-tight text-white sm:text-4xl">
                {profile.displayName}
              </h1>
              {profile.verified && (
                <p className="text-sm font-medium text-emerald-100">{t(dict, 'auction.sellerProfile.verified')}</p>
              )}
            </div>
            <ul className="grid gap-2 sm:grid-cols-3">
              <li className="flex items-start gap-2 rounded-2xl bg-white/15 px-3 py-2.5 text-sm backdrop-blur-sm">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>{t(dict, 'auction.sellerProfile.memberSince', { date: memberSince })}</span>
              </li>
              <li className="flex items-start gap-2 rounded-2xl bg-white/15 px-3 py-2.5 text-sm backdrop-blur-sm">
                <ShoppingBag className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  {t(dict, 'auction.sellerProfile.completedSales', {
                    count: profile.completedSalesCount,
                  })}
                </span>
              </li>
              <li className="flex items-start gap-2 rounded-2xl bg-white/15 px-3 py-2.5 text-sm backdrop-blur-sm">
                <Star className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  {hasRatings && averageStars != null ? (
                    <>
                      {t(dict, 'auction.sellerProfile.ratingsSummary', {
                        average: averageStars.toFixed(1),
                        count: profile.ratingCount,
                      })}{' '}
                      <span className="text-amber-200" aria-hidden>
                        {starRow(averageStars)}
                      </span>
                    </>
                  ) : (
                    t(dict, 'auction.sellerProfile.noRatingsYet')
                  )}
                </span>
              </li>
            </ul>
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
          </div>
        </div>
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
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-semibold text-lg">{t(dict, 'auction.sellerProfile.activeListings')}</h2>
          <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-violet-800 dark:bg-violet-400/15 dark:text-violet-100">
            {listingCount}
          </span>
        </div>
        {listingCount === 0 ? (
          <p className="text-sm text-muted">{t(dict, 'auction.sellerProfile.noActiveListings')}</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {profile.listings.map((l) => (
              <li key={l.id} className="min-w-0">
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
                    bidCount: l._count.bids,
                    saleMode: l.saleMode === 'fixed_price' ? 'fixed_price' : 'auction',
                    listingKind: 'user',
                    sellerProfileId: profile.id,
                    sellerName: profile.displayName,
                    sellerRatingAvg: profile.averageStars,
                    category: null,
                    currency: l.currency,
                  }}
                />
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
              <li key={r.id} className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 text-sm">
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
