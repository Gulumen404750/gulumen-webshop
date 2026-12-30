import type { Product } from '@/lib/data'

/** Hidden/archived products and missing IDs are not purchasable; stock checks are separate. */
export function isAvailableCartProduct(product: Pick<Product, 'active' | 'archived'> | undefined): boolean {
  return product != null && product.active !== false && product.archived !== true
}

export function unavailableCartProductIds(ids: readonly string[], products: readonly Pick<Product, 'id' | 'active' | 'archived'>[]): string[] {
  const byId = new Map(products.map((product) => [product.id, product]))
  return [...new Set(ids)].filter((id) => !isAvailableCartProduct(byId.get(id)))
}

/** Remove every variant of a confirmed unavailable product, preserving all other cart lines. */
export function removeUnavailableCartLines<T extends { productId: string }>(items: T[], ids: readonly string[]): T[] {
  const unavailable = new Set(ids)
  const next = items.filter((item) => !unavailable.has(item.productId))
  return next.length === items.length ? items : next
}
