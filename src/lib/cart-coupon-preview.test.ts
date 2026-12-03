import { describe, expect, it } from 'vitest'
import {
  buildCartCouponPreviewInputs,
  cartCouponDiscountPercent,
} from './cart-coupon-preview'
import { computeCheckoutTotals } from './checkout'

describe('buildCartCouponPreviewInputs', () => {
  it('applies the 10% registration promo when no typed coupon exists', () => {
    const inputs = buildCartCouponPreviewInputs({
      promoActive: true,
      promoPercent: 0.1,
      typedCoupon: null,
    })
    expect(inputs.coupon.percent).toBe(0.1)
    expect(inputs.abandonedCart).toBeNull()
    expect(cartCouponDiscountPercent(inputs)).toBe(0.1)
  })

  it('recalculates abandoned-cart percent from stored eligible lines', () => {
    const inputs = buildCartCouponPreviewInputs({
      promoActive: false,
      promoPercent: 0,
      typedCoupon: {
        code: 'KOSAR-10-ABC',
        discountType: 'percent',
        discountValue: 10,
        minOrderHuf: null,
        source: 'abandoned_cart',
        eligibleItems: [{ productId: 'p1', qty: 2 }],
      },
    })
    expect(inputs.abandonedCart?.percent).toBe(0.1)
    expect(inputs.abandonedCart?.eligibleItems).toEqual([{ productId: 'p1', qty: 2 }])
    expect(inputs.coupon.percent).toBe(0)
  })

  it('prefers a typed percent coupon over the inactive promo', () => {
    const inputs = buildCartCouponPreviewInputs({
      promoActive: true,
      promoPercent: 0.1,
      typedCoupon: {
        code: 'GLM-TEST',
        discountType: 'percent',
        discountValue: 10,
        minOrderHuf: null,
        source: 'gamification',
      },
    })
    expect(inputs.coupon.percent).toBe(0.1)
    expect(inputs.abandonedCart).toBeNull()
  })

  it('recomputes abandoned-cart discount when line quantity changes', () => {
    const typed = {
      code: 'KOSAR-10-ABC',
      discountType: 'percent' as const,
      discountValue: 10,
      minOrderHuf: null,
      source: 'abandoned_cart',
      eligibleItems: [{ productId: 'p1', qty: 2 }],
    }
    const inputs = buildCartCouponPreviewInputs({
      promoActive: false,
      promoPercent: 0,
      typedCoupon: typed,
    })
    const oneQty = computeCheckoutTotals({
      lines: [{ productId: 'p1', qty: 1, priceHuf: 10000, fulfillmentType: 'stock', name: 'A' }],
      coupon: inputs.coupon,
      abandonedCart: inputs.abandonedCart,
      luckySpin: null,
    })
    const twoQty = computeCheckoutTotals({
      lines: [{ productId: 'p1', qty: 2, priceHuf: 10000, fulfillmentType: 'stock', name: 'A' }],
      coupon: inputs.coupon,
      abandonedCart: inputs.abandonedCart,
      luckySpin: null,
    })
    expect(oneQty.couponDiscountHuf).toBe(1000)
    expect(twoQty.couponDiscountHuf).toBe(2000)
    expect(twoQty.couponDiscountHuf).toBeGreaterThan(oneQty.couponDiscountHuf)
  })

  it('does not apply abandoned-cart percent to a product added after restore', () => {
    const typed = {
      code: 'KOSAR-10-ABC',
      discountType: 'percent' as const,
      discountValue: 10,
      minOrderHuf: null,
      source: 'abandoned_cart',
      eligibleItems: [{ productId: 'p1', qty: 1 }],
    }
    const inputs = buildCartCouponPreviewInputs({
      promoActive: false,
      promoPercent: 0,
      typedCoupon: typed,
    })
    const totals = computeCheckoutTotals({
      lines: [
        { productId: 'p1', qty: 1, priceHuf: 10_000, fulfillmentType: 'stock', name: 'A' },
        { productId: 'p2', qty: 1, priceHuf: 8_000, fulfillmentType: 'stock', name: 'B' },
      ],
      coupon: inputs.coupon,
      abandonedCart: inputs.abandonedCart,
      luckySpin: null,
    })
    expect(totals.couponDiscountHuf).toBe(1_000)
    expect(totals.merchandiseTotalHuf).toBe(17_000)
  })
})