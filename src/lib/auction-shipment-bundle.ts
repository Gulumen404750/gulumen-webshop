import { prisma, isDbConfigured } from '@/lib/prisma'

export async function createShipmentBundleFromOrders(input: {
  buyerUserId: string
  auctionOrderIds: string[]
}) {
  if (!isDbConfigured()) return { ok: false as const, code: 'no_db' as const }
  if (input.auctionOrderIds.length < 2) {
    return { ok: false as const, code: 'min_two_orders' as const }
  }

  const orders = await prisma.auctionOrder.findMany({
    where: {
      id: { in: input.auctionOrderIds },
      buyerUserId: input.buyerUserId,
      status: { in: ['pending_payment', 'paid'] },
    },
    include: {
      listing: { select: { sellerProfileId: true } },
      shipmentBundleItem: true,
    },
  })
  if (orders.length !== input.auctionOrderIds.length) {
    return { ok: false as const, code: 'invalid_orders' as const }
  }
  if (orders.some((o) => o.shipmentBundleItem)) {
    return { ok: false as const, code: 'already_bundled' as const }
  }

  const sellerIds = new Set(orders.map((o) => o.listing.sellerProfileId))
  if (sellerIds.size !== 1) {
    return { ok: false as const, code: 'different_sellers' as const }
  }
  const sellerProfileId = orders[0]!.listing.sellerProfileId

  const bundle = await prisma.auctionShipmentBundle.create({
    data: {
      buyerUserId: input.buyerUserId,
      sellerProfileId,
      status: 'draft',
      items: {
        create: orders.map((o) => ({ auctionOrderId: o.id })),
      },
    },
    include: { items: true },
  })

  return { ok: true as const, bundle }
}

export async function listBuyerShipmentBundles(buyerUserId: string) {
  if (!isDbConfigured()) return []
  return prisma.auctionShipmentBundle.findMany({
    where: { buyerUserId },
    orderBy: { createdAt: 'desc' },
    include: {
      items: { include: { auctionOrder: { include: { listing: { select: { title: true } } } } } },
      seller: { select: { displayName: true } },
    },
  })
}

export async function markShipmentBundleReady(bundleId: string, buyerUserId: string) {
  if (!isDbConfigured()) return null
  return prisma.auctionShipmentBundle.updateMany({
    where: { id: bundleId, buyerUserId, status: 'draft' },
    data: { status: 'ready' },
  })
}