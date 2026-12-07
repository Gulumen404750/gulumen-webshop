import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPublicSellerProfile } from '@/lib/auction-seller-public'
import { getServerSession, resolveSessionUserId } from '@/lib/auth'
import { AuctionSellerMessageButton } from '@/components/auction/AuctionSellerMessageButton'
import { AuctionListingCard } from '@/components/auction/AuctionListingCard'

type Props = { params: { profileId: string } }

export default async function AuctionSellerPublicPage({ params }: Props) {
  const profile = await getPublicSellerProfile(params.profileId)
  if (!profile) notFound()

  const session = await getServerSession()
  const viewerUserId = session ? await resolveSessionUserId(session) : null
  return (
    <div className="max-w-3xl space-y-6 pb-12">
      <header className="space-y-2">
        <h1 className="font-heading text-2xl font-bold">{profile.displayName}</h1>
        {profile.verified && <p className="text-xs text-green-700">Ellenőrzött eladó</p>}
        {profile.averageStars != null && (
          <p className="text-sm text-muted">
            {profile.averageStars} ★ · {profile.ratingCount} értékelés
          </p>
        )}
        <AuctionSellerMessageButton
          sellerProfileId={profile.id}
          sellerUserId={profile.userId}
          viewerUserId={viewerUserId}
        />
      </header>

      <section>
        <h2 className="font-semibold mb-3">Aktív hirdetések</h2>
        {profile.listings.length === 0 ? (
          <p className="text-sm text-muted">Nincs aktív hirdetés.</p>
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
        <h2 className="font-semibold mb-3">Értékelések</h2>
        {profile.ratings.length === 0 ? (
          <p className="text-sm text-muted">Még nincs értékelés.</p>
        ) : (
          <ul className="space-y-3">
            {profile.ratings.map((r) => (
              <li key={r.id} className="rounded-xl border p-3 text-sm">
                <p className="font-medium">{r.stars} ★</p>
                {r.comment && <p className="mt-1 whitespace-pre-wrap">{r.comment}</p>}
                {r.listing?.title && (
                  <p className="mt-1 text-xs text-muted">· {r.listing.title}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}