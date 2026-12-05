import { prisma, isDbConfigured } from '@/lib/prisma'

export type AuctionBetaStats = {
  testersRegistered: number
  betaListings: number
  betaBids: number
  betaOrders: number
  betaOrdersPaid: number
  feedbackOpen: number
  feedbackTotal: number
}

export async function fetchAuctionBetaStats(): Promise<AuctionBetaStats> {
  if (!isDbConfigured()) {
    return {
      testersRegistered: 0,
      betaListings: 0,
      betaBids: 0,
      betaOrders: 0,
      betaOrdersPaid: 0,
      feedbackOpen: 0,
      feedbackTotal: 0,
    }
  }

  const [
    betaListings,
    betaBids,
    betaOrders,
    betaOrdersPaid,
    feedbackOpen,
    feedbackTotal,
    testersRegistered,
  ] = await Promise.all([
    prisma.auctionListing.count({ where: { isBetaTest: true } }),
    prisma.auctionBid.count({ where: { isBetaTest: true } }),
    prisma.auctionOrder.count({ where: { isBetaTest: true } }),
    prisma.auctionOrder.count({ where: { isBetaTest: true, status: 'paid' } }),
    prisma.auctionBetaFeedback.count({ where: { status: 'open' } }),
    prisma.auctionBetaFeedback.count(),
    prisma.user.count({
      where: {
        OR: [
          { auctionBids: { some: { isBetaTest: true } } },
          { sellerProfile: { is: { listings: { some: { isBetaTest: true } } } } },
        ],
      },
    }),
  ])

  return {
    testersRegistered,
    betaListings,
    betaBids,
    betaOrders,
    betaOrdersPaid,
    feedbackOpen,
    feedbackTotal,
  }
}

/**
 * Csak isBetaTest=true aukciós rekordok törlése. Shop Order/Product/User érintetlen.
 */
export async function purgeAuctionBetaTestData(): Promise<Record<string, number>> {
  if (!isDbConfigured()) return {}

  const betaListingIds = (
    await prisma.auctionListing.findMany({
      where: { isBetaTest: true },
      select: { id: true },
    })
  ).map((r) => r.id)

  const counts: Record<string, number> = {
    listings: betaListingIds.length,
  }

  if (betaListingIds.length === 0) {
    const fb = await prisma.auctionBetaFeedback.deleteMany({})
    counts.feedback = fb.count
    return counts
  }

  await prisma.$transaction(async (tx) => {
    const notif = await tx.auctionNotification.deleteMany({
      where: { listingId: { in: betaListingIds } },
    })
    counts.notifications = notif.count

    const watch = await tx.auctionWatchlist.deleteMany({
      where: { listingId: { in: betaListingIds } },
    })
    counts.watchlists = watch.count

    const trans = await tx.auctionListingTranslation.deleteMany({
      where: { listingId: { in: betaListingIds } },
    })
    counts.translations = trans.count

    const disputes = await tx.marketplaceDispute.deleteMany({
      where: { listingId: { in: betaListingIds } },
    })
    counts.disputes = disputes.count

    const ratings = await tx.sellerRating.deleteMany({
      where: { listingId: { in: betaListingIds } },
    })
    counts.ratings = ratings.count

    const bundleItems = await tx.auctionShipmentBundleItem.deleteMany({
      where: { auctionOrder: { listingId: { in: betaListingIds } } },
    })
    counts.shipmentBundleItems = bundleItems.count

    const orders = await tx.auctionOrder.deleteMany({
      where: { listingId: { in: betaListingIds } },
    })
    counts.orders = orders.count

    const bids = await tx.auctionBid.deleteMany({
      where: { listingId: { in: betaListingIds } },
    })
    counts.bids = bids.count

    const autos = await tx.auctionAutoBid.deleteMany({
      where: { listingId: { in: betaListingIds } },
    })
    counts.autoBids = autos.count

    const locks = await tx.inventoryChannelLock.deleteMany({
      where: { referenceId: { in: betaListingIds } },
    })
    counts.inventoryLocks = locks.count

    const listings = await tx.auctionListing.deleteMany({
      where: { id: { in: betaListingIds } },
    })
    counts.listingsDeleted = listings.count

    const orphanBids = await tx.auctionBid.deleteMany({ where: { isBetaTest: true } })
    counts.orphanBids = orphanBids.count

    const orphanOrders = await tx.auctionOrder.deleteMany({ where: { isBetaTest: true } })
    counts.orphanOrders = orphanOrders.count

    const fb = await tx.auctionBetaFeedback.deleteMany({})
    counts.feedback = fb.count
  })

  return counts
}