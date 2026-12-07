import { prisma, isDbConfigured } from '@/lib/prisma'
import { COMPLETED_AUCTION_ORDER_WHERE, PUBLIC_SELLER_RATING_ORDER_WHERE } from '@/lib/auction-seller-stats'

export async function getPublicSellerProfile(sellerProfileId: string) {
  if (!isDbConfigured()) return null
  const profile = await prisma.sellerProfile.findFirst({
    where: { id: sellerProfileId, suspended: false },
    select: {
      id: true,
      userId: true,
      displayName: true,
      sellerType: true,
      verified: true,
      createdAt: true,
      listings: {
        where: { status: 'active' },
        orderBy: { createdAt: 'desc' },
        take: 48,
        select: {
          id: true,
          title: true,
          coverImage: true,
          currentPriceHuf: true,
          startPriceHuf: true,
          saleMode: true,
          endsAt: true,
          currency: true,
        },
      },
      ratings: {
        where: {
          auctionOrder: PUBLIC_SELLER_RATING_ORDER_WHERE,
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          stars: true,
          comment: true,
          createdAt: true,
          listing: { select: { title: true } },
        },
      },
    },
  })
  if (!profile) return null

  const completedSalesCount = await prisma.auctionOrder.count({
    where: {
      ...COMPLETED_AUCTION_ORDER_WHERE,
      listing: { sellerProfileId: profile.id },
    },
  })

  const stars = profile.ratings.map((r) => r.stars)
  const avgStars =
    stars.length > 0 ? Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10 : null

  return {
    ...profile,
    ratingCount: stars.length,
    averageStars: avgStars,
    completedSalesCount,
  }
}