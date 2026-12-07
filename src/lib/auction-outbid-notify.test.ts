import { describe, expect, it } from 'vitest'
import { placeBidOnListing } from '@/lib/auction-bidding-engine'
import { shouldNotifyPreviousLeaderOutbid } from '@/lib/auction-outbid-notify'

describe('shouldNotifyPreviousLeaderOutbid', () => {
  it('notifies when leader changes to another bidder', () => {
    expect(
      shouldNotifyPreviousLeaderOutbid({
        previousHighBidderId: 'a',
        newHighBidderId: 'b',
        triggeringBidderUserId: 'b',
      })
    ).toBe(true)
  })

  it('does not notify when proxy keeps same leader', () => {
    const listing = {
      id: 'L1',
      sellerUserId: 's',
      startPriceHuf: 1000,
      currentPriceHuf: 1000,
      bidIncrementHuf: 100,
      reservePriceHuf: null,
      status: 'active' as const,
      endsAt: new Date('2030-01-01'),
      bidCount: 1,
      highBidderUserId: 'u0',
      listingCreatedAt: new Date('2020-01-01'),
    }
    const r = placeBidOnListing({
      listing,
      bidderUserId: 'u1',
      bidAmountHuf: 1500,
      autoBids: [{ userId: 'u0', maxAmountHuf: 5000 }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(
      shouldNotifyPreviousLeaderOutbid({
        previousHighBidderId: 'u0',
        newHighBidderId: r.listing.highBidderUserId,
        triggeringBidderUserId: 'u1',
      })
    ).toBe(false)
  })
})