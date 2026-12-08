import { prisma, isDbConfigured } from '@/lib/prisma'
import { resolveAuctionListingCardImage } from '@/lib/auction-listing-images'

export type AuctionWatchlistItem = {
  listingId: string
  title: string
  coverImage: string | null
  currentPriceHuf: number
  startPriceHuf: number
  endsAt: string
  status: string
  bidCount: number
  currency?: string | null
}

export async function resolveAuctionWatchlistForUser(userId: string): Promise<{
  listingIds: string[]
  items: AuctionWatchlistItem[]
  removedOrphanIds: string[]
}> {
  if (!isDbConfigured()) return { listingIds: [], items: [], removedOrphanIds: [] }

  const rows = await prisma.auctionWatchlist.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          coverImage: true,
          images: true,
          currentPriceHuf: true,
          startPriceHuf: true,
          endsAt: true,
          status: true,
          currency: true,
          _count: { select: { bids: true } },
        },
      },
    },
  })

  const removedOrphanIds: string[] = []
  const items: AuctionWatchlistItem[] = []

  for (const row of rows) {
    if (!row.listing) {
      removedOrphanIds.push(row.listingId)
      continue
    }
    const l = row.listing
    if (l.status === 'cancelled' || l.status === 'draft') {
      removedOrphanIds.push(l.id)
      continue
    }
    items.push({
      listingId: l.id,
      title: l.title,
      coverImage: resolveAuctionListingCardImage(l.coverImage, l.images),
      currentPriceHuf: l.currentPriceHuf,
      startPriceHuf: l.startPriceHuf,
      endsAt: l.endsAt.toISOString(),
      status: l.status,
      bidCount: l._count.bids,
      currency: l.currency,
    })
  }

  if (removedOrphanIds.length > 0) {
    await prisma.auctionWatchlist.deleteMany({
      where: { userId, listingId: { in: removedOrphanIds } },
    })
  }

  return {
    listingIds: items.map((i) => i.listingId),
    items,
    removedOrphanIds,
  }
}