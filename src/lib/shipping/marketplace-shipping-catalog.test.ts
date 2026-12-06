import { afterEach, describe, expect, it } from 'vitest'
import {
  buildMarketplaceShippingCatalog,
  marketplaceShippingPreviewNote,
  validateMarketplaceShippingOffers,
} from '@/lib/shipping/marketplace-shipping-catalog'
import { DEFAULT_FREE_SHIPPING_RULES } from '@/lib/shipping/free-shipping-settings'

const ENV_KEYS = ['SHIPPING_FOXPOST_MODE', 'SHIPPING_GLS_MODE', 'SHIPPING_MPL_MODE', 'SHIPPING_DPD_MODE'] as const

describe('marketplace-shipping-catalog', () => {
  afterEach(() => {
    for (const key of ENV_KEYS) delete process.env[key]
  })

  it('sandbox env shows foxpost with configured fee', () => {
    process.env.SHIPPING_FOXPOST_MODE = 'sandbox'
    const catalog = buildMarketplaceShippingCatalog({ rules: DEFAULT_FREE_SHIPPING_RULES })
    const fox = catalog.options.find((o) => o.carrierId === 'foxpost' && o.kind === 'parcel_locker')
    expect(fox?.active).toBe(true)
    expect(fox?.feeHuf).toBe(1_790)
  })

  it('disabled env marks carrier inactive with reason', () => {
    const catalog = buildMarketplaceShippingCatalog({ rules: DEFAULT_FREE_SHIPPING_RULES })
    const fox = catalog.options.find((o) => o.carrierId === 'foxpost' && o.kind === 'parcel_locker')
    expect(fox?.active).toBe(false)
    expect(fox?.inactiveReason).toMatch(/SHIPPING_FOXPOST_MODE/)
  })

  it('shop free threshold does not zero marketplace shipping preview', () => {
    process.env.SHIPPING_FOXPOST_MODE = 'sandbox'
    const preview = marketplaceShippingPreviewNote(30_000, [{ carrierId: 'foxpost', kind: 'parcel_locker' }])
    expect(preview.shopFreeWouldApply).toBe(true)
    expect(preview.lines[0]?.feeHuf).toBeGreaterThan(0)
  })

  it('validate rejects empty offers', () => {
    expect(validateMarketplaceShippingOffers([]).ok).toBe(false)
  })
})