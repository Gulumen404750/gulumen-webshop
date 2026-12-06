import { describe, expect, it } from 'vitest'
import {
  AUTO_PERCENT_INCREMENT_FROM_MS,
  computeBidIncrementHuf,
  incrementPolicy,
  minimumNextBidHuf,
  snapshotAuctionBidRules,
} from '@/lib/auction-increment'

describe('auction-increment', () => {
  it('keeps fixed increment on listing', () => {
    expect(computeBidIncrementHuf(1000, 100)).toBe(100)
    expect(minimumNextBidHuf(1000, 500, true, 100)).toBe(1100)
  })

  it('uses legacy tier for null increment before deploy epoch', () => {
    const created = new Date(AUTO_PERCENT_INCREMENT_FROM_MS - 60_000)
    expect(incrementPolicy({ customIncrement: null, listingCreatedAt: created })).toBe('tier')
    expect(computeBidIncrementHuf(1000, { customIncrement: null, listingCreatedAt: created })).toBe(100)
  })

  it('uses 5% min 250 for null increment after deploy epoch', () => {
    const created = new Date(AUTO_PERCENT_INCREMENT_FROM_MS + 60_000)
    expect(incrementPolicy({ customIncrement: null, listingCreatedAt: created })).toBe('percent')
    expect(computeBidIncrementHuf(1000, { customIncrement: null, listingCreatedAt: created })).toBe(250)
    expect(computeBidIncrementHuf(10_000, { customIncrement: null, listingCreatedAt: created })).toBe(500)
  })

  it('first bid uses start price as minimum', () => {
    const snap = snapshotAuctionBidRules({
      startPriceHuf: 1000,
      currentPriceHuf: 0,
      hasBids: false,
      bidIncrementHuf: 100,
      listingCreatedAt: new Date('2020-01-01'),
    })
    expect(snap.minimumNextBidHuf).toBe(1000)
    expect(snap.bidIncrementHuf).toBe(100)
  })
})