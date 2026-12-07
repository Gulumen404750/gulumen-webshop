import { prisma, isDbConfigured } from '@/lib/prisma'

/** Aukciós hirdetéshez kötött webshop termék – nem kap Szerencsekerék kedvezményt. */
const AUCTION_BLOCK_LISTING_STATUSES = ['active', 'sold', 'ended'] as const

export async function findAuctionBlockedShopProductIds(
  productIds: readonly string[]
): Promise<Set<string>> {
  const ids = [...new Set(productIds.filter(Boolean))]
  if (ids.length === 0 || !isDbConfigured()) return new Set()

  const rows = await prisma.auctionListing.findMany({
    where: {
      shopProductId: { in: ids },
      status: { in: [...AUCTION_BLOCK_LISTING_STATUSES] },
    },
    select: { shopProductId: true },
  })

  const blocked = new Set<string>()
  for (const row of rows) {
    if (row.shopProductId) blocked.add(row.shopProductId)
  }
  return blocked
}

/** Szűri a spin terméklistát és a kosár spin-kedvezményét aukcióhoz kötött SKU-kra. */
export function excludeBlockedFromLuckySpinSet(
  spinProductIds: readonly string[],
  blocked: ReadonlySet<string>
): string[] {
  return spinProductIds.filter((id) => !blocked.has(id))
}