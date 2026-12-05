/**
 * Webshop kedvencek – láthatóság, számláló, szerencsekerék jogosultság.
 */

import type { Product } from '@/lib/data'
import { getDisplayStock, isUnlimitedStock } from '@/lib/data'
import { isStorefrontVisible } from '@/lib/storefront-config'

export type WishlistAvailability = 'available' | 'unavailable' | 'hidden'

/** Kedvencek oldalon megjelenik-e (rejtett = archivált / inaktív / törölt / sourcing). */
export function getWishlistAvailability(product: Product | null | undefined): WishlistAvailability {
  if (!product) return 'hidden'
  if (product.archived === true || product.active === false) return 'hidden'
  if (product.type === 'sourcing_deal') return 'hidden'
  if (!isStorefrontVisible(product)) return 'hidden'
  if (!isUnlimitedStock(product) && getDisplayStock(product) <= 0) return 'unavailable'
  return 'available'
}

/** Fejléc számláló – csak megvásárolható / elérhető készletű kedvencek. */
export function isWishlistCounterItem(product: Product | null | undefined): boolean {
  return getWishlistAvailability(product) === 'available'
}

/** Szerencsekerék – aktív, archiválatlan, készletes (vagy végtelen) termékek. */
export function isLuckySpinEligibleProduct(product: {
  active: boolean
  archived: boolean
  type?: string
  stock?: number
}): boolean {
  if (product.archived || !product.active) return false
  if (product.type === 'sourcing_deal') return false
  const stock = product.stock ?? 0
  if (stock === -1) return true
  return stock > 0
}

export type ResolvedWishlistItem = {
  product: Product
  availability: WishlistAvailability
}

export function partitionWishlistProducts(
  orderedIds: string[],
  products: Product[]
): {
  visibleItems: ResolvedWishlistItem[]
  visibleIds: string[]
  availableCount: number
  hiddenIds: string[]
} {
  const byId = new Map(products.map((p) => [p.id, p]))
  const visibleItems: ResolvedWishlistItem[] = []
  const hiddenIds: string[] = []
  let availableCount = 0

  for (const id of orderedIds) {
    const product = byId.get(id)
    if (!product) {
      hiddenIds.push(id)
      continue
    }
    const availability = getWishlistAvailability(product)
    if (availability === 'hidden') {
      hiddenIds.push(id)
      continue
    }
    visibleItems.push({ product, availability })
    if (availability === 'available') availableCount += 1
  }

  return {
    visibleItems,
    visibleIds: visibleItems.map((i) => i.product.id),
    availableCount,
    hiddenIds,
  }
}