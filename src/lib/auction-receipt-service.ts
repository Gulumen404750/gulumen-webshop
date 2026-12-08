import { prisma, isDbConfigured } from '@/lib/prisma'
import { isRealAuctionPaymentAllowed } from '@/lib/auction-beta'
import { readEnv } from '@/lib/bootstrap-auth-env'
import { sendAuctionDeliveryReceiptEmail } from '@/lib/auction-email-send'
import {
  canBuyerDecideReceipt,
  canRecordVerifiedDelivery,
  decideSellerPayout,
  formatReceiptDeadline,
  isOpenDisputeStatus,
  parseReceiptConfirmDays,
  receiptDeadlineAt,
  shouldAutoCloseReceipt,
  type PayoutDecision,
  type ReceiptOrderSnapshot,
} from '@/lib/auction-receipt-payout'

const orderInclude = {
  listing: { select: { id: true, title: true } },
  disputes: { select: { id: true, status: true } },
} as const

type OrderRow = {
  id: string
  status: string
  buyerUserId: string
  deliveredAt: Date | null
  receiptDeadlineAt: Date | null
  receiptDecision: string | null
  payoutStatus: string
  payoutReference: string | null
  listing: { id: string; title: string }
  disputes: { id: string; status: string }[]
}

function snapshot(order: OrderRow): ReceiptOrderSnapshot {
  return {
    id: order.id,
    status: order.status,
    deliveredAt: order.deliveredAt,
    receiptDecision: order.receiptDecision,
    payoutStatus: order.payoutStatus,
    payoutReference: order.payoutReference,
  }
}

function hasOpenDispute(order: OrderRow): boolean {
  return order.disputes.some((dispute) => isOpenDisputeStatus(dispute.status))
}

export function isSellerPayoutLiveRequested(): boolean {
  return readEnv('AUCTION_SELLER_PAYOUT_LIVE')?.trim().toLowerCase() === 'true'
}

export function isSimulatedAuctionDeliveryAllowed(): boolean {
  return !isRealAuctionPaymentAllowed()
}

export function currentReceiptConfirmDays(): number {
  return parseReceiptConfirmDays(readEnv('AUCTION_RECEIPT_CONFIRM_DAYS'))
}

async function loadOrder(orderId: string): Promise<OrderRow | null> {
  if (!isDbConfigured()) return null
  return prisma.auctionOrder.findUnique({
    where: { id: orderId },
    include: orderInclude,
  })
}

async function writePayout(order: OrderRow, decision: PayoutDecision): Promise<PayoutDecision> {
  if (decision.reason === 'already_recorded') return decision
  if (decision.status === order.payoutStatus && decision.reference === order.payoutReference) return decision
  await prisma.auctionOrder.update({
    where: { id: order.id },
    data: {
      payoutStatus: decision.status,
      payoutReference: decision.reference,
      payoutReleasedAt: decision.status === 'released_simulated' ? new Date() : null,
    },
  })
  return decision
}

export async function recordVerifiedAuctionDelivery(orderId: string, now = new Date()) {
  const order = await loadOrder(orderId)
  if (!order) return { ok: false as const, code: 'not_found' }
  if (!canRecordVerifiedDelivery(snapshot(order))) {
    return {
      ok: true as const,
      already: true,
      deliveredAt: order.deliveredAt,
      receiptDeadlineAt: order.receiptDeadlineAt,
    }
  }
  const deadline = receiptDeadlineAt(now, currentReceiptConfirmDays())
  const changed = await prisma.auctionOrder.updateMany({
    where: { id: order.id, status: 'paid', deliveredAt: null },
    data: {
      deliveredAt: now,
      receiptDeadlineAt: deadline,
      payoutStatus: 'not_due',
    },
  })
  if (changed.count === 0) {
    return {
      ok: true as const,
      already: true,
      deliveredAt: order.deliveredAt,
      receiptDeadlineAt: order.receiptDeadlineAt,
    }
  }
  await sendAuctionDeliveryReceiptEmail({
    userId: order.buyerUserId,
    listingId: order.listing.id,
    listingTitle: order.listing.title,
    orderId: order.id,
    deadlineLabel: formatReceiptDeadline(deadline),
  })
  return {
    ok: true as const,
    already: false,
    deliveredAt: now,
    receiptDeadlineAt: deadline,
  }
}

export async function acceptAuctionReceipt(orderId: string, buyerUserId: string, now = new Date()) {
  const order = await loadOrder(orderId)
  if (!order || order.buyerUserId !== buyerUserId) return { ok: false as const, code: 'not_found' }
  if (order.receiptDecision === 'accepted' || order.receiptDecision === 'auto_accepted') {
    const payout = await writePayout(
      order,
      decideSellerPayout({
        order: snapshot(order),
        openDispute: hasOpenDispute(order),
        livePayoutRequested: isSellerPayoutLiveRequested(),
      })
    )
    return { ok: true as const, already: true, payout }
  }
  if (!canBuyerDecideReceipt(snapshot(order))) return { ok: false as const, code: 'receipt_not_allowed' }

  const updatedCount = await prisma.auctionOrder.updateMany({
    where: { id: order.id, buyerUserId, receiptDecision: null, deliveredAt: { not: null }, status: 'paid' },
    data: {
      receiptDecision: 'accepted',
      receiptDecidedAt: now,
      buyerConfirmedReceiptAt: now,
    },
  })
  if (updatedCount.count === 0) return { ok: false as const, code: 'receipt_not_allowed' }

  const fresh = await loadOrder(order.id)
  if (!fresh) return { ok: false as const, code: 'not_found' }
  const payout = await writePayout(
    fresh,
    decideSellerPayout({
      order: snapshot(fresh),
      openDispute: hasOpenDispute(fresh),
      livePayoutRequested: isSellerPayoutLiveRequested(),
    })
  )
  return { ok: true as const, already: false, payout }
}

export async function reportAuctionReceiptProblem(
  orderId: string,
  buyerUserId: string,
  note: string,
  now = new Date()
) {
  const order = await loadOrder(orderId)
  if (!order || order.buyerUserId !== buyerUserId) return { ok: false as const, code: 'not_found' }
  if (order.receiptDecision === 'problem') {
    return { ok: true as const, already: true, payoutStatus: 'held' as const }
  }
  if (!canBuyerDecideReceipt(snapshot(order))) return { ok: false as const, code: 'receipt_not_allowed' }

  const body = note.trim() || 'A vevő problémát jelzett az átvételkor.'
  const changed = await prisma.$transaction(async (tx) => {
    const updated = await tx.auctionOrder.updateMany({
      where: { id: order.id, buyerUserId, receiptDecision: null, deliveredAt: { not: null }, status: 'paid' },
      data: {
        receiptDecision: 'problem',
        receiptDecidedAt: now,
        payoutStatus: 'held',
        payoutReference: null,
        payoutReleasedAt: null,
      },
    })
    if (updated.count === 0) return 0
    const open = order.disputes.some((dispute) => isOpenDisputeStatus(dispute.status))
    if (!open) {
      await tx.marketplaceDispute.create({
        data: {
          auctionOrderId: order.id,
          listingId: order.listing.id,
          reporterUserId: buyerUserId,
          subject: 'Átvételi probléma',
          body,
          status: 'open',
        },
      })
    }
    return updated.count
  })
  if (changed === 0) return { ok: false as const, code: 'receipt_not_allowed' }
  return { ok: true as const, already: false, payoutStatus: 'held' as const }
}

export async function closeExpiredAuctionReceipts(now = new Date()) {
  if (!isDbConfigured()) return { closed: 0, held: 0 }
  const due = await prisma.auctionOrder.findMany({
    where: {
      status: 'paid',
      deliveredAt: { not: null },
      receiptDecision: null,
      receiptDeadlineAt: { lte: now },
    },
    include: orderInclude,
  })
  let closed = 0
  let held = 0
  for (const order of due) {
    if (!shouldAutoCloseReceipt({
      order: snapshot(order),
      deadlineAt: order.receiptDeadlineAt,
      now,
      openDispute: hasOpenDispute(order),
    })) {
      if (hasOpenDispute(order) && order.payoutStatus !== 'held' && order.payoutStatus !== 'released_simulated') {
        await prisma.auctionOrder.update({
          where: { id: order.id },
          data: { payoutStatus: 'held' },
        })
        held += 1
      }
      continue
    }
    const changed = await prisma.auctionOrder.updateMany({
      where: { id: order.id, receiptDecision: null },
      data: {
        receiptDecision: 'auto_accepted',
        receiptDecidedAt: now,
        buyerConfirmedReceiptAt: now,
      },
    })
    if (changed.count === 0) continue
    const fresh = await loadOrder(order.id)
    if (!fresh) continue
    await writePayout(
      fresh,
      decideSellerPayout({
        order: snapshot(fresh),
        openDispute: hasOpenDispute(fresh),
        livePayoutRequested: isSellerPayoutLiveRequested(),
      })
    )
    closed += 1
  }
  return { closed, held }
}
