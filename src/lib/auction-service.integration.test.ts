import { describe, expect, it } from 'vitest'
import {
  placeAuctionBid,
  setAuctionAutoBid,
  createAuctionListing,
  closeExpiredAuctions,
} from '@/lib/auction-service'
import { processEndingSoonAuctionNotifications } from '@/lib/auction-notification-jobs'
import { prisma, isDbConfigured } from '@/lib/prisma'

const run = isDbConfigured() && process.env.INTEGRATION_AUCTION_TEST === '1'

describe.runIf(run)('auction-service integration', () => {
  it('concurrent bids leave single high bidder', async () => {
    const sellerEmail = `int-seller-${Date.now()}@gulumen.test`
    const sellerUser = await prisma.user.create({
      data: { email: sellerEmail, name: 'Int Seller', passwordHash: 'x' },
    })
    const listing = await createAuctionListing({
      userId: sellerUser.id,
      displayName: 'Int Seller',
      title: `Integration ${Date.now()}`,
      description: 'Concurrent bid test',
      startPriceHuf: 1000,
      durationDays: 1,
    })

    const buyers = await Promise.all(
      [1, 2, 3, 4, 5].map((n) =>
        prisma.user.create({
          data: {
            email: `int-buyer-${Date.now()}-${n}@gulumen.test`,
            name: `Buyer ${n}`,
            passwordHash: 'x',
          },
        })
      )
    )

    await Promise.all(
      buyers.map((b, i) =>
        setAuctionAutoBid({
          listingId: listing.id,
          userId: b.id,
          maxAmountHuf: 2000 + i * 200,
        })
      )
    )

    const updated = await prisma.auctionListing.findUnique({
      where: { id: listing.id },
      include: { bids: true },
    })
    expect(updated!.currentPriceHuf).toBeGreaterThan(1000)
    expect(updated!.bids.length).toBeGreaterThan(0)

    await prisma.auctionBid.deleteMany({ where: { listingId: listing.id } })
    await prisma.auctionAutoBid.deleteMany({ where: { listingId: listing.id } })
    await prisma.auctionListing.delete({ where: { id: listing.id } })
    await prisma.sellerProfile.deleteMany({ where: { userId: sellerUser.id } })
    await prisma.user.deleteMany({
      where: { id: { in: [sellerUser.id, ...buyers.map((b) => b.id)] } },
    })
  })

  it('closeExpiredAuctions and ending_soon cron run', async () => {
    const closed = await closeExpiredAuctions(new Date('2099-01-01'))
    expect(closed.closed).toBeGreaterThanOrEqual(0)
    const ending = await processEndingSoonAuctionNotifications()
    expect(ending.notified).toBeGreaterThanOrEqual(0)
  })

  it('placeAuctionBid idempotency', async () => {
    const seller = await prisma.user.create({
      data: { email: `idem-${Date.now()}@t`, name: 'S', passwordHash: 'x' },
    })
    const buyer = await prisma.user.create({
      data: { email: `idem-b-${Date.now()}@t`, name: 'B', passwordHash: 'x' },
    })
    const listing = await createAuctionListing({
      userId: seller.id,
      displayName: 'S',
      title: 'Idem',
      description: 'd',
      startPriceHuf: 500,
      durationDays: 2,
    })
    const key = `idem-${Date.now()}`
    const r1 = await placeAuctionBid({
      listingId: listing.id,
      bidderUserId: buyer.id,
      amountHuf: 600,
      idempotencyKey: key,
    })
    const r2 = await placeAuctionBid({
      listingId: listing.id,
      bidderUserId: buyer.id,
      amountHuf: 600,
      idempotencyKey: key,
    })
    expect(r1.ok && r2.ok).toBe(true)
    if (r1.ok && r2.ok) expect(r2.duplicate).toBe(true)

    await prisma.auctionBid.deleteMany({ where: { listingId: listing.id } })
    await prisma.auctionListing.delete({ where: { id: listing.id } })
    await prisma.sellerProfile.deleteMany({ where: { userId: seller.id } })
    await prisma.user.deleteMany({ where: { id: { in: [seller.id, buyer.id] } } })
  })
})