import { describe, expect, it } from 'vitest'
import {
  buildAuctionListingLivePublic,
  buildAuctionListingLiveViewer,
} from '@/lib/auction-listing-live'

describe('auction-listing-live', () => {
  it('builds public minimum and step', () => {
    const pub = buildAuctionListingLivePublic({
      listingId: 'L1',
      version: 3,
      status: 'active',
      startPriceHuf: 1000,
      currentPriceHuf: 1000,
      bidCount: 1,
      bidIncrementHuf: 100,
      listingCreatedAt: new Date('2020-01-01'),
      currency: 'HUF',
      endsAt: new Date('2099-01-01'),
    })
    expect(pub.minimumNextBidHuf).toBe(1100)
    expect(pub.bidIncrementStepHuf).toBe(100)
    expect(pub.displayPriceHuf).toBe(1000)
  })

  it('viewer leading and outbid flags', () => {
    expect(
      buildAuctionListingLiveViewer({
        viewerUserId: 'u1',
        highBidderUserId: 'u1',
        bidCount: 2,
        viewerHasBid: true,
        viewerHasAutoBid: false,
        viewerAutoBidMaxHuf: null,
      }).isLeading
    ).toBe(true)

    expect(
      buildAuctionListingLiveViewer({
        viewerUserId: 'u1',
        highBidderUserId: 'u2',
        bidCount: 3,
        viewerHasBid: true,
        viewerHasAutoBid: false,
        viewerAutoBidMaxHuf: null,
      }).isOutbid
    ).toBe(true)
  })
})