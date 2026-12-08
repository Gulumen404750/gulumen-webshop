import { describe, expect, it } from 'vitest'
import {
  applyAntiSniping,
  closeListing,
  placeBidOnListing,
  type AuctionEngineListing,
} from '@/lib/auction-bidding-engine'

function baseListing(over: Partial<AuctionEngineListing> = {}): AuctionEngineListing {
  const endsAt = new Date('2026-12-10T12:00:00Z')
  return {
    id: 'L1',
    sellerUserId: 'seller',
    startPriceHuf: 1000,
    currentPriceHuf: 0,
    bidIncrementHuf: 100,
    reservePriceHuf: null,
    status: 'active',
    endsAt,
    bidCount: 0,
    highBidderUserId: null,
    ...over,
  }
}

describe('auction-bidding-engine', () => {
  it('1 – first manual bid at start price', () => {
    const r = placeBidOnListing({
      listing: baseListing(),
      bidderUserId: 'u1',
      bidAmountHuf: 1000,
      autoBids: [],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.listing.currentPriceHuf).toBe(1000)
    expect(r.listing.highBidderUserId).toBe('u1')
  })

  it('1b – táska scenario: 0 licit, currentPrice 0, start 1000, licit és max proxy', () => {
    const listing = baseListing({ startPriceHuf: 1000, currentPriceHuf: 0, bidCount: 0 })
    const manual = placeBidOnListing({
      listing,
      bidderUserId: 'buyer',
      bidAmountHuf: 1000,
      autoBids: [],
    })
    expect(manual.ok).toBe(true)
    if (!manual.ok) return
    expect(manual.listing.currentPriceHuf).toBe(1000)

    const fresh = baseListing({ startPriceHuf: 1000, currentPriceHuf: 0, bidCount: 0 })
    const withProxyMax = placeBidOnListing({
      listing: fresh,
      bidderUserId: 'buyer',
      bidAmountHuf: 1150,
      autoBids: [{ userId: 'buyer', maxAmountHuf: 1150 }],
    })
    expect(withProxyMax.ok).toBe(true)
    if (!withProxyMax.ok) return
    expect(withProxyMax.listing.currentPriceHuf).toBe(1150)
  })

  it('2 – rejects bid below minimum increment', () => {
    const r = placeBidOnListing({
      listing: baseListing({ currentPriceHuf: 1000, bidCount: 1, highBidderUserId: 'u0' }),
      bidderUserId: 'u1',
      bidAmountHuf: 1050,
      autoBids: [],
    })
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.code).toBe('bid_too_low')
  })

  it('3 – proxy auto-bid counters challenger', () => {
    const r = placeBidOnListing({
      listing: baseListing({ currentPriceHuf: 1000, bidCount: 1, highBidderUserId: 'u0' }),
      bidderUserId: 'u1',
      bidAmountHuf: 1500,
      autoBids: [{ userId: 'u0', maxAmountHuf: 5000 }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.listing.highBidderUserId).toBe('u0')
    expect(r.listing.currentPriceHuf).toBe(1600)
  })

  it('4 – challenger proxy wins higher max', () => {
    const r = placeBidOnListing({
      listing: baseListing({ currentPriceHuf: 1000, bidCount: 1, highBidderUserId: 'u0' }),
      bidderUserId: 'u1',
      bidAmountHuf: 2000,
      autoBids: [
        { userId: 'u0', maxAmountHuf: 1500 },
        { userId: 'u1', maxAmountHuf: 3000 },
      ],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.listing.highBidderUserId).toBe('u1')
    expect(r.listing.currentPriceHuf).toBeGreaterThanOrEqual(1600)
  })

  it('5 – tie max keeps incumbent', () => {
    const r = placeBidOnListing({
      listing: baseListing({ currentPriceHuf: 2000, bidCount: 2, highBidderUserId: 'u0' }),
      bidderUserId: 'u1',
      bidAmountHuf: 2500,
      autoBids: [
        { userId: 'u0', maxAmountHuf: 2500 },
        { userId: 'u1', maxAmountHuf: 2500 },
      ],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.listing.highBidderUserId).toBe('u0')
  })

  it('6 – anti-sniping adds 60s inside the last minute only', () => {
    const endsAt = new Date('2026-12-10T12:00:00Z')
    const at61s = new Date(endsAt.getTime() - 61_000)
    expect(applyAntiSniping(endsAt, at61s)).toBeNull()

    const at20s = new Date(endsAt.getTime() - 20_000)
    const extended = applyAntiSniping(endsAt, at20s)
    expect(extended?.getTime()).toBe(endsAt.getTime() + 60_000)

    const after = new Date(endsAt.getTime() + 1_000)
    expect(applyAntiSniping(endsAt, after)).toBeNull()
  })

  it('6b – valid last-minute bid extends once, including the robot reply', () => {
    const endsAt = new Date('2026-12-10T12:00:00Z')
    const at101 = new Date(endsAt.getTime() - 61_000)
    const first = placeBidOnListing({
      listing: baseListing({ endsAt, currentPriceHuf: 1000, bidCount: 1, highBidderUserId: 'u0' }),
      bidderUserId: 'u1',
      bidAmountHuf: 1200,
      autoBids: [],
      now: at101,
    })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.extendedEndsAt).toBeUndefined()
    expect(first.listing.endsAt.getTime()).toBe(endsAt.getTime())

    const at20 = new Date(endsAt.getTime() - 20_000)
    const second = placeBidOnListing({
      listing: first.listing,
      bidderUserId: 'u2',
      bidAmountHuf: 3000,
      autoBids: [
        { userId: 'u1', maxAmountHuf: 2000 },
        { userId: 'u3', maxAmountHuf: 10000 },
      ],
      now: at20,
    })
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.placedBids.length).toBeGreaterThan(1)
    expect(second.listing.endsAt.getTime()).toBe(endsAt.getTime() + 60_000)

    const again = placeBidOnListing({
      listing: second.listing,
      bidderUserId: 'u0',
      bidAmountHuf: 8000,
      autoBids: [],
      now: new Date(second.listing.endsAt.getTime() - 20_000),
    })
    expect(again.ok).toBe(true)
    if (!again.ok) return
    expect(again.listing.endsAt.getTime()).toBe(second.listing.endsAt.getTime() + 60_000)

    const late = placeBidOnListing({
      listing: again.listing,
      bidderUserId: 'u2',
      bidAmountHuf: 20000,
      autoBids: [],
      now: new Date(again.listing.endsAt.getTime() + 1000),
    })
    expect(late.ok).toBe(false)
  })

  it('6c – rejected bid does not extend', () => {
    const endsAt = new Date('2026-12-10T12:00:00Z')
    const now = new Date(endsAt.getTime() - 20_000)
    const r = placeBidOnListing({
      listing: baseListing({ endsAt, currentPriceHuf: 1000, bidCount: 1, highBidderUserId: 'u0' }),
      bidderUserId: 'u1',
      bidAmountHuf: 1000,
      autoBids: [],
      now,
    })
    expect(r.ok).toBe(false)
  })

  it('7 – self bid forbidden', () => {
    const r = placeBidOnListing({
      listing: baseListing(),
      bidderUserId: 'seller',
      bidAmountHuf: 1000,
      autoBids: [],
    })
    expect(r.ok).toBe(false)
  })

  it('8 – ended auction rejected', () => {
    const r = placeBidOnListing({
      listing: baseListing({ endsAt: new Date('2020-01-01') }),
      bidderUserId: 'u1',
      bidAmountHuf: 1000,
      autoBids: [],
      now: new Date('2026-01-01'),
    })
    expect(r.ok).toBe(false)
  })

  it('9 – close without bids', () => {
    const c = closeListing(baseListing(), new Date('2026-12-11'))
    expect(c.winnerUserId).toBeNull()
    expect(c.status).toBe('ended')
  })

  it('10 – close with winner', () => {
    const c = closeListing(
      baseListing({ currentPriceHuf: 5000, bidCount: 3, highBidderUserId: 'u9' }),
      new Date('2026-12-11')
    )
    expect(c.status).toBe('sold')
    expect(c.winnerUserId).toBe('u9')
  })

  it('11 – reserve not met', () => {
    const c = closeListing(
      baseListing({
        currentPriceHuf: 500,
        bidCount: 1,
        highBidderUserId: 'u1',
        reservePriceHuf: 2000,
      }),
      new Date('2026-12-11')
    )
    expect(c.winnerUserId).toBeNull()
  })

  it('12b – incumbent proxy counters up to 1600 ceiling', () => {
    const r = placeBidOnListing({
      listing: baseListing({ currentPriceHuf: 1000, bidCount: 1, highBidderUserId: 'leader' }),
      bidderUserId: 'challenger',
      bidAmountHuf: 1500,
      autoBids: [{ userId: 'leader', maxAmountHuf: 1600 }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.listing.highBidderUserId).toBe('leader')
    expect(r.listing.currentPriceHuf).toBe(1600)
  })

  it('12c – challenger beats exhausted proxy ceiling', () => {
    const r = placeBidOnListing({
      listing: baseListing({ currentPriceHuf: 1600, bidCount: 2, highBidderUserId: 'leader' }),
      bidderUserId: 'challenger',
      bidAmountHuf: 1700,
      autoBids: [{ userId: 'leader', maxAmountHuf: 1600 }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.listing.highBidderUserId).toBe('challenger')
    expect(r.listing.currentPriceHuf).toBe(1700)
  })

  it('12 – idempotent path: already high bidder blocked', () => {
    const r = placeBidOnListing({
      listing: baseListing({ currentPriceHuf: 1500, bidCount: 1, highBidderUserId: 'u1' }),
      bidderUserId: 'u1',
      bidAmountHuf: 2000,
      autoBids: [],
    })
    expect(r.ok).toBe(false)
  })
})