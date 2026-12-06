import { describe, expect, it } from 'vitest'
import { normalizeAuctionListingCreatePricing } from '@/lib/auction-listing-sale-mode'

describe('auction-listing-sale-mode', () => {
  it('auction mode rejects reserve and buy now', () => {
    expect(
      normalizeAuctionListingCreatePricing({
        saleMode: 'auction',
        startPriceHuf: 1000,
        durationDays: 7,
        buyNowPriceHuf: 5000,
      }).ok
    ).toBe(false)
    expect(
      normalizeAuctionListingCreatePricing({
        saleMode: 'auction',
        startPriceHuf: 1000,
        reservePriceHuf: 2000,
      }).ok
    ).toBe(false)
  })

  it('auction mode accepts increment and duration', () => {
    const r = normalizeAuctionListingCreatePricing({
      saleMode: 'auction',
      startPriceHuf: 1000,
      durationDays: 7,
      bidIncrementHuf: 100,
    })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.saleMode).toBe('auction')
      expect(r.bidIncrementHuf).toBe(100)
    }
  })

  it('fixed mode rejects bid fields', () => {
    expect(
      normalizeAuctionListingCreatePricing({
        saleMode: 'fixed_price',
        fixedPriceHuf: 3000,
        bidIncrementHuf: 100,
      }).ok
    ).toBe(false)
  })

  it('fixed mode uses single price', () => {
    const r = normalizeAuctionListingCreatePricing({
      saleMode: 'fixed_price',
      fixedPriceHuf: 4500,
    })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.startPriceHuf).toBe(4500)
      expect(r.bidIncrementHuf).toBeNull()
    }
  })
})