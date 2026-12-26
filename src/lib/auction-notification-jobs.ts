import { prisma, isDbConfigured } from '@/lib/prisma'
import { createAuctionNotification } from '@/lib/auction-notifications'
import { sendAuctionEndingFavoriteEmail } from '@/lib/auction-email-send'

const ENDING_SOON_MS = 60 * 60 * 1000

/** Watchlist + aktív licitálók értesítése 1 órán belül lejáró aukciókról (cron). */
export async function processEndingSoonAuctionNotifications(now = new Date()) {
  if (!isDbConfigured()) return { notified: 0 }
  const windowEnd = new Date(now.getTime() + ENDING_SOON_MS)
  const listings = await prisma.auctionListing.findMany({
    where: {
      status: 'active',
      endsAt: { gt: now, lte: windowEnd },
    },
    select: {
      id: true,
      title: true,
      endsAt: true,
      watchlists: { select: { userId: true } },
      bids: { select: { bidderUserId: true }, distinct: ['bidderUserId'] },
    },
  })

  let notified = 0
  const listingIds = listings.map((l) => l.id)
  const recentRows =
    listingIds.length === 0
      ? []
      : await prisma.auctionNotification.findMany({
          where: {
            listingId: { in: listingIds },
            kind: 'ending_soon',
            createdAt: { gte: new Date(now.getTime() - ENDING_SOON_MS) },
          },
          select: { userId: true, listingId: true },
        })
  const recentKeys = new Set(recentRows.map((r) => `${r.userId}:${r.listingId}`))

  for (const listing of listings) {
    const userIds = new Set<string>()
    for (const w of listing.watchlists) userIds.add(w.userId)
    for (const b of listing.bids) userIds.add(b.bidderUserId)

    for (const userId of userIds) {
      if (recentKeys.has(`${userId}:${listing.id}`)) continue

      await createAuctionNotification({
        userId,
        kind: 'ending_soon',
        title: 'Hamarosan lejár az aukció',
        body: `${listing.title} — ${listing.endsAt.toLocaleString('hu-HU')}`,
        href: `/auction/listing/${listing.id}`,
        listingId: listing.id,
      })
      notified += 1
    }
  }
  return { notified }
}

/** E-mail: csak kedvenc (watchlist), egyszer / hirdetés, ~1 órával lejárat előtt. */
export async function processEndingSoonFavoriteEmails(now = new Date()) {
  if (!isDbConfigured()) return { emailed: 0 }
  const windowEnd = new Date(now.getTime() + ENDING_SOON_MS)
  const listings = await prisma.auctionListing.findMany({
    where: {
      status: 'active',
      endsAt: { gt: now, lte: windowEnd },
    },
    select: {
      id: true,
      title: true,
      endsAt: true,
      watchlists: { select: { userId: true } },
    },
  })

  let emailed = 0
  for (const listing of listings) {
    for (const w of listing.watchlists) {
      const r = await sendAuctionEndingFavoriteEmail({
        userId: w.userId,
        listingId: listing.id,
        listingTitle: listing.title,
        endsAt: listing.endsAt,
      })
      if (r.sent) emailed += 1
    }
  }
  return { emailed }
}

export async function notifyAuctionWonAndPayment(params: {
  listingId: string
  listingTitle: string
  winnerUserId: string
  sellerUserId: string
  finalPriceHuf: number
}) {
  await createAuctionNotification({
    userId: params.winnerUserId,
    kind: 'won',
    title: 'Megnyerted az aukciót!',
    body: `${params.listingTitle} — ${params.finalPriceHuf.toLocaleString('hu-HU')} Ft`,
    href: `/auction/listing/${params.listingId}`,
    listingId: params.listingId,
  })
  await createAuctionNotification({
    userId: params.winnerUserId,
    kind: 'payment_pending',
    title: 'Fizetés szükséges',
    body: `A nyertes aukció kifizetése 48 órán belül szükséges.`,
    href: `/profil/aukcio/megnyert`,
    listingId: params.listingId,
  })
  await createAuctionNotification({
    userId: params.sellerUserId,
    kind: 'sale_complete',
    title: 'Az aukciód elkelt',
    body: `${params.listingTitle} — várható kifizetés a vevőtől.`,
    href: `/profil/aukcio/eladasok`,
    listingId: params.listingId,
  })
}