import type { Product } from '@/lib/data'
import { isSaleActive } from '@/lib/storefront-config'

/** Ugyanaz a szabály, mint az „Akciók most” popupban. */
export function isEligibleForDealPopup(p: Product): boolean {
  if (!isSaleActive(p)) return false
  if (p.type === 'sourcing_deal') return false
  const hasImage = Boolean(p.image && String(p.image).trim())
  const hasName = Boolean(
    (p.name && String(p.name).trim()) || (p.nameEn && String(p.nameEn).trim())
  )
  const hasPrice = Number(p.discountPriceHuf ?? p.priceHuf) > 0
  return hasImage && hasName && hasPrice
}

export function filterEligibleDealProducts(products: Product[]): Product[] {
  return products.filter(isEligibleForDealPopup)
}