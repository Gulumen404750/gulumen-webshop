import { describe, expect, it } from 'vitest'
import {
  AUCTION_TERMS_VERSION,
  isAuctionTermsAcceptanceCurrent,
} from '@/lib/auction-terms'

describe('auction terms acceptance', () => {
  it('requires matching version and timestamp', () => {
    expect(
      isAuctionTermsAcceptanceCurrent({
        auctionTermsAcceptedAt: new Date(),
        auctionTermsVersion: AUCTION_TERMS_VERSION,
      })
    ).toBe(true)
    expect(
      isAuctionTermsAcceptanceCurrent({
        auctionTermsAcceptedAt: new Date(),
        auctionTermsVersion: 'old',
      })
    ).toBe(false)
    expect(
      isAuctionTermsAcceptanceCurrent({
        auctionTermsAcceptedAt: null,
        auctionTermsVersion: AUCTION_TERMS_VERSION,
      })
    ).toBe(false)
  })
})