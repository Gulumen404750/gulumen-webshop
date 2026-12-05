import { describe, expect, it } from 'vitest'
import { placeBidOnListing, type AuctionEngineListing } from '@/lib/auction-bidding-engine'

function listing(): AuctionEngineListing {
  return {
    id: 'L',
    sellerUserId: 'seller',
    startPriceHuf: 1000,
    currentPriceHuf: 1000,
    bidIncrementHuf: 100,
    reservePriceHuf: null,
    status: 'active',
    endsAt: new Date('2030-01-01'),
    bidCount: 1,
    highBidderUserId: 'u0',
  }
}

describe('concurrent proxy bidders', () => {
  it('serial bids from 5 users raise price deterministically', () => {
    let state = listing()
    const users = ['u1', 'u2', 'u3', 'u4', 'u5']
    for (const u of users) {
      const r = placeBidOnListing({
        listing: state,
        bidderUserId: u,
        bidAmountHuf: 5000,
        autoBids: users.map((id) => ({ userId: id, maxAmountHuf: 4000 + Number(id.slice(1)) * 100 })),
      })
      expect(r.ok).toBe(true)
      if (r.ok) state = r.listing
    }
    expect(state.currentPriceHuf).toBeGreaterThan(1000)
    expect(state.highBidderUserId).toBeTruthy()
  })
})