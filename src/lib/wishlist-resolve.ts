import { prisma, isDbConfigured } from '@/lib/prisma'
import { getProductsByIdsFromDb } from '@/lib/products'
import { getLikedProductIdsByUser } from '@/lib/product-likes'
import { getDismissedProductIdsByUser } from '@/lib/product-dismiss'
import { partitionWishlistProducts, type ResolvedWishlistItem } from '@/lib/wishlist-catalog'
import type { Product } from '@/lib/data'
import { getProductByIdAsync } from '@/lib/data'

export type ShopWishlistPayload = {
  productIds: string[]
  products: Product[]
  items: ResolvedWishlistItem[]
  availableCount: number
  dismissedIds: string[]
  removedOrphanIds: string[]
}

/** Törölt termékhez tartozó like sorok eltávolítása (user szinten vagy globálisan). */
export async function purgeOrphanProductLikesForUser(userId: string): Promise<string[]> {
  if (!isDbConfigured()) return []
  const likes = await prisma.productLike.findMany({
    where: { userId },
    select: { id: true, productId: true },
  })
  if (likes.length === 0) return []

  const productIds = [...new Set(likes.map((l) => l.productId))]
  const existing = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: { id: true },
  })
  const existingSet = new Set(existing.map((p) => p.id))
  const orphanIds = productIds.filter((id) => !existingSet.has(id))
  if (orphanIds.length === 0) return []

  await prisma.productLike.deleteMany({
    where: { userId, productId: { in: orphanIds } },
  })
  await prisma.productDismiss.deleteMany({
    where: { userId, productId: { in: orphanIds } },
  })
  return orphanIds
}

export async function purgeProductLikesForProduct(productId: string): Promise<number> {
  if (!isDbConfigured()) return 0
  const [likes, dismiss] = await Promise.all([
    prisma.productLike.deleteMany({ where: { productId } }),
    prisma.productDismiss.deleteMany({ where: { productId } }),
  ])
  return likes.count + dismiss.count
}

export async function resolveShopWishlistForUser(
  userId: string,
  email?: string
): Promise<ShopWishlistPayload> {
  const [dismissedIds, removedOrphanIds] = await Promise.all([
    getDismissedProductIdsByUser(userId),
    purgeOrphanProductLikesForUser(userId),
  ])

  const rawIds = await getLikedProductIdsByUser(userId, email)

  let products: Product[] = []
  if (isDbConfigured()) {
    products = await getProductsByIdsFromDb(rawIds)
  } else {
    for (const id of rawIds) {
      const p = await getProductByIdAsync(id)
      if (p) products.push(p)
    }
  }

  const { visibleItems, visibleIds, availableCount, hiddenIds } = partitionWishlistProducts(
    rawIds,
    products
  )

  return {
    productIds: visibleIds,
    products: visibleItems.map((i) => i.product),
    items: visibleItems,
    availableCount,
    dismissedIds,
    removedOrphanIds: [...removedOrphanIds, ...hiddenIds.filter((id) => !products.some((p) => p.id === id))],
  }
}