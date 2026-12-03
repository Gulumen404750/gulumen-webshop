import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('cart page coupon preview wiring', () => {
  const src = readFileSync(join(process.cwd(), 'src/app/kosar/page.tsx'), 'utf-8')

  it('applies promo and typed coupons via computeCheckoutTotals', () => {
    expect(src).toContain('buildCartCouponPreviewInputs')
    expect(src).toContain('useStoredTypedCoupon')
    expect(src).toContain('formatAbandonedCartValidityEmailDate')
    expect(src).toContain('gamification.couponValidUntil')
    expect(src).toContain('useCatCoupon')
    expect(src).toContain('couponDiscountHuf')
    expect(src).toContain('computeAbandonedCartLineDiscounts')
    expect(src).toContain('abandonedOfferLineDiscount')
    expect(src).not.toMatch(/coupon:\s*\{\s*percent:\s*0\s*\}/)
  })
})