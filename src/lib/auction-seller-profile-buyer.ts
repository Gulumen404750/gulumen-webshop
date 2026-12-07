import { prisma, isDbConfigured } from '@/lib/prisma'
import { evaluateAuctionRatingEligibility } from '@/lib/auction-rating-eligibility'

/** Vevő rendelései ennél az eladónál, amikre még értékelhet (átvétel után, egyszer). */
export async function listViewerRatingEligibleOrdersForSeller(
  viewerUserId: string,
  sellerProfileId: string
) {
  if (!isDbConfigured()) return []
  const orders = await prisma.auctionOrder.findMany({
    where: {
      buyerUserId: viewerUserId,
      isBetaTest: false,
      listing: { sellerProfileId },
    },
    include: {
      sellerRating: { select: { id: true } },
      listing: {
        select: {
          id: true,
          title: true,
          sellerProfileId: true,
          seller: { select: { userId: true } },
        },
      },
    },
    orderBy: { updatedAt: 'desc' },
    take: 20,
  })

  return orders
    .filter((order) =>
      evaluateAuctionRatingEligibility(
        {
          status: order.status,
          buyerConfirmedReceiptAt: order.buyerConfirmedReceiptAt,
          buyerUserId: order.buyerUserId,
          sellerRating: order.sellerRating,
          listing: order.listing,
        },
        viewerUserId
      ).ok
    )
    .map((order) => ({
      id: order.id,
      status: order.status,
      buyerUserId: order.buyerUserId,
      buyerConfirmedReceiptAt: order.buyerConfirmedReceiptAt?.toISOString() ?? null,
      sellerRating: order.sellerRating,
      listing: order.listing,
      listingTitle: order.listing.title,
    }))
}