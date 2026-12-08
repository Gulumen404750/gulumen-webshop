import { prisma, isDbConfigured } from '@/lib/prisma'

export type AuctionRatingEligibility =
  | { ok: true }
  | { ok: false; code: string }

export async function getAuctionOrderForBuyer(orderId: string, buyerUserId: string) {
  if (!isDbConfigured()) return null
  return prisma.auctionOrder.findFirst({
    where: { id: orderId, buyerUserId },
    include: {
      listing: { select: { id: true, sellerProfileId: true, seller: { select: { userId: true } } } },
      sellerRating: { select: { id: true } },
    },
  })
}

export function evaluateAuctionRatingEligibility(order: {
  status: string
  isBetaTest?: boolean
  deliveredAt?: Date | null
  buyerConfirmedReceiptAt: Date | null
  buyerUserId: string
  sellerRating: { id: string } | null
  listing: { seller: { userId: string } }
}, reviewerUserId: string): AuctionRatingEligibility {
  if (reviewerUserId === order.listing.seller.userId) {
    return { ok: false, code: 'own_listing' }
  }
  if (order.buyerUserId !== reviewerUserId) {
    return { ok: false, code: 'not_buyer' }
  }
  if (order.status === 'cancelled' || order.status === 'refunded') {
    return { ok: false, code: 'order_closed' }
  }
  if (order.status !== 'paid') {
    return { ok: false, code: 'payment_required' }
  }
  if (!order.deliveredAt && !order.buyerConfirmedReceiptAt) {
    return { ok: false, code: 'receipt_not_confirmed' }
  }
  if (order.sellerRating) {
    return { ok: false, code: 'already_rated' }
  }
  return { ok: true }
}

export function canConfirmAuctionReceipt(order: {
  status: string
  buyerUserId: string
  deliveredAt?: Date | null
  receiptDecision?: string | null
  buyerConfirmedReceiptAt: Date | null
}, buyerUserId: string): boolean {
  return (
    order.buyerUserId === buyerUserId &&
    order.status === 'paid' &&
    order.deliveredAt != null &&
    order.receiptDecision == null &&
    order.buyerConfirmedReceiptAt == null
  )
}