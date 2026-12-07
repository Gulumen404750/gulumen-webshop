import { prisma, isDbConfigured } from '@/lib/prisma'

export type AuctionNotificationKind =
  | 'outbid'
  | 'won'
  | 'ending_soon'
  | 'payment_pending'
  | 'seller_new_bid'
  | 'sale_complete'
  | 'shipping_status'
  | 'direct_message'

export async function createAuctionNotification(input: {
  userId: string
  kind: AuctionNotificationKind | string
  title: string
  body?: string
  href?: string
  listingId?: string
}) {
  if (!isDbConfigured()) return null
  return prisma.auctionNotification.create({
    data: {
      userId: input.userId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      href: input.href,
      listingId: input.listingId,
    },
  })
}

export async function listAuctionNotifications(userId: string, limit = 50) {
  if (!isDbConfigured()) return []
  return prisma.auctionNotification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 100),
  })
}

export async function countUnreadAuctionNotifications(userId: string) {
  if (!isDbConfigured()) return 0
  return prisma.auctionNotification.count({
    where: { userId, readAt: null },
  })
}

export async function markAuctionNotificationRead(userId: string, id: string) {
  if (!isDbConfigured()) return null
  return prisma.auctionNotification.updateMany({
    where: { id, userId },
    data: { readAt: new Date() },
  })
}

export async function markAllAuctionNotificationsRead(userId: string) {
  if (!isDbConfigured()) return null
  return prisma.auctionNotification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  })
}