import { capCombinedCouponPercent } from '@/lib/coupon-config'
import { isAbandonedCartSource, type AbandonedCartOfferDiscount } from '@/lib/abandoned-cart-offer'
import type { StoredTypedCoupon } from '@/lib/typed-coupon-storage'

export type CartCouponPreviewInputs = {
  coupon: { percent: number; fixedHuf?: number }
  abandonedCart: AbandonedCartOfferDiscount | null
  /** Megjelenítéshez: regisztrációs / macska promo % (0–1), ha nincs typed kupon. */
  promoPercent: number
  promoActive: boolean
}

/**
 * Kosár összesítő: promo kupon + localStorage typed kupon (elhagyott kosár, beváltott kód).
 */
export function buildCartCouponPreviewInputs(params: {
  promoActive: boolean
  promoPercent: number
  typedCoupon: StoredTypedCoupon | null
}): CartCouponPreviewInputs {
  const typed = params.typedCoupon
  if (typed && isAbandonedCartSource(typed.source) && typed.discountType === 'percent') {
    return {
      coupon: { percent: 0 },
      abandonedCart: {
        percent: capCombinedCouponPercent(typed.discountValue / 100),
        eligibleItems: typed.eligibleItems ?? [],
      },
      promoPercent: params.promoPercent,
      promoActive: params.promoActive,
    }
  }

  if (typed?.discountType === 'percent') {
    return {
      coupon: {
        percent: capCombinedCouponPercent(typed.discountValue / 100),
      },
      abandonedCart: null,
      promoPercent: params.promoPercent,
      promoActive: params.promoActive,
    }
  }

  if (typed?.discountType === 'fixed' && typed.discountValue > 0) {
    return {
      coupon: { percent: 0, fixedHuf: Math.floor(typed.discountValue) },
      abandonedCart: null,
      promoPercent: params.promoPercent,
      promoActive: params.promoActive,
    }
  }

  const promoFraction =
    params.promoActive && params.promoPercent > 0
      ? capCombinedCouponPercent(params.promoPercent)
      : 0

  return {
    coupon: { percent: promoFraction },
    abandonedCart: null,
    promoPercent: params.promoPercent,
    promoActive: params.promoActive,
  }
}

export function cartCouponDiscountPercent(inputs: CartCouponPreviewInputs): number {
  if (inputs.abandonedCart && inputs.abandonedCart.percent > 0) {
    return inputs.abandonedCart.percent
  }
  if (inputs.coupon.percent > 0) {
    return inputs.coupon.percent
  }
  return 0
}

/**
 * Fizetés összesítő: %-os kupon címke. Kombinált esetben a választott/extra %,
 * csak elhagyott-kosár kuponnál pedig annak %-a (nem 0%).
 */
export function checkoutPercentCouponLabelFraction(
  effectiveCouponPercent: number,
  abandonedCartPercent: number | null | undefined
): number {
  if (effectiveCouponPercent > 0) return effectiveCouponPercent
  return abandonedCartPercent ?? 0
}