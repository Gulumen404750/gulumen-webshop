import { describe, expect, it } from 'vitest'
import {
  computeFreeShippingRemainingHuf,
  computeShippingFeeHuf,
  FREE_SHIPPING_THRESHOLD_HUF_DEFAULT,
} from '@/lib/shipping/free-shipping-rules'
import { DEFAULT_FREE_SHIPPING_RULES, mergeFreeShippingRules } from '@/lib/shipping/free-shipping-settings'

describe('free-shipping-rules', () => {
  it('shop: 25000 felett ingyenes', () => {
    expect(
      computeShippingFeeHuf({
        channel: 'shop',
        merchandiseTotalHuf: FREE_SHIPPING_THRESHOLD_HUF_DEFAULT - 1,
      })
    ).toBeGreaterThan(0)
    expect(
      computeShippingFeeHuf({
        channel: 'shop',
        merchandiseTotalHuf: FREE_SHIPPING_THRESHOLD_HUF_DEFAULT,
      })
    ).toBe(0)
  })

  it('shop: kosár progress', () => {
    expect(
      computeFreeShippingRemainingHuf({
        channel: 'shop',
        merchandiseTotalHuf: 20_000,
      })
    ).toBe(5_000)
  })

  it('auction user listing: no webshop free threshold', () => {
    expect(
      computeShippingFeeHuf({
        channel: 'auction',
        merchandiseTotalHuf: 100_000,
        auctionUserListing: true,
        sellerOffersFreeShipping: false,
      })
    ).toBeGreaterThan(0)
  })

  it('auction: seller free shipping', () => {
    expect(
      computeShippingFeeHuf({
        channel: 'auction',
        merchandiseTotalHuf: 5_000,
        auctionUserListing: true,
        sellerOffersFreeShipping: true,
      })
    ).toBe(0)
  })

  it('per-carrier threshold overrides country default', () => {
    const rules = mergeFreeShippingRules({
      shop: {
        ...DEFAULT_FREE_SHIPPING_RULES.shop,
        byCountry: { HU: { thresholdHuf: 25_000 } },
        byCarrier: { foxpost: { HU: 30_000 } },
      },
    })
    expect(
      computeShippingFeeHuf({
        channel: 'shop',
        merchandiseTotalHuf: 28_000,
        countryCode: 'HU',
        carrierId: 'foxpost',
        rules,
      })
    ).toBeGreaterThan(0)
    expect(
      computeShippingFeeHuf({
        channel: 'shop',
        merchandiseTotalHuf: 28_000,
        countryCode: 'HU',
        carrierId: 'gls',
        rules,
      })
    ).toBe(0)
  })

  it('outlet can differ from shop', () => {
    const rules = mergeFreeShippingRules({
      outlet: {
        ...DEFAULT_FREE_SHIPPING_RULES.outlet,
        defaultThresholdHuf: 15_000,
        byCountry: { HU: { thresholdHuf: 15_000 } },
      },
    })
    expect(
      computeShippingFeeHuf({
        channel: 'outlet',
        merchandiseTotalHuf: 16_000,
        rules,
      })
    ).toBe(0)
  })
})