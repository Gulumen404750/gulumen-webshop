import { prisma, isDbConfigured } from '@/lib/prisma'

export type AuctionEmailKind = 'outbid' | 'ending_favorite' | 'delivery_receipt'

export async function tryClaimAuctionEmailDelivery(input: {
  userId: string
  kind: AuctionEmailKind
  listingId: string
  referenceKey: string
}): Promise<boolean> {
  if (!isDbConfigured()) return false
  try {
    await prisma.auctionEmailDelivery.create({
      data: {
        userId: input.userId,
        kind: input.kind,
        listingId: input.listingId,
        referenceKey: input.referenceKey,
      },
    })
    return true
  } catch {
    return false
  }
}