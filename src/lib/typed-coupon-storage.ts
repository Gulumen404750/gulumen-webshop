import type { AbandonedCartEligibleItem } from '@/lib/abandoned-cart-offer'
import { parseEligibleItems } from '@/lib/abandoned-cart-offer'

const STORAGE_KEY = 'gulumen.typedCouponCode'

export const TYPED_COUPON_STORAGE_EVENT = 'gulumen-typed-coupon-change'

function notifyTypedCouponChange(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(TYPED_COUPON_STORAGE_EVENT))
}

export type StoredTypedCoupon = {
  code: string
  discountType: 'percent' | 'fixed'
  discountValue: number
  minOrderHuf: number | null
  source?: string | null
  eligibleItems?: AbandonedCartEligibleItem[]
  /** ISO – elhagyott-kosár ajánlat / visszaállító link (ugyanaz, mint a kupon `validUntil`). */
  validUntil?: string | null
}

export function readTypedCoupon(): StoredTypedCoupon | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredTypedCoupon
    if (!parsed?.code || (parsed.discountType !== 'percent' && parsed.discountType !== 'fixed')) {
      return null
    }
    if (!Number.isFinite(parsed.discountValue) || parsed.discountValue < 1) return null
    return {
      code: String(parsed.code).trim().toUpperCase(),
      discountType: parsed.discountType,
      discountValue: Math.floor(parsed.discountValue),
      minOrderHuf: parsed.minOrderHuf == null ? null : Math.floor(parsed.minOrderHuf),
      source: parsed.source ? String(parsed.source) : undefined,
      eligibleItems: parseEligibleItems(parsed.eligibleItems),
      validUntil:
        parsed.validUntil != null && String(parsed.validUntil).trim()
          ? String(parsed.validUntil).trim()
          : undefined,
    }
  } catch {
    return null
  }
}

export function writeTypedCoupon(coupon: StoredTypedCoupon | null): void {
  if (typeof window === 'undefined') return
  try {
    if (!coupon) window.localStorage.removeItem(STORAGE_KEY)
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(coupon))
    notifyTypedCouponChange()
  } catch {
    /* ignore quota / private mode */
  }
}
