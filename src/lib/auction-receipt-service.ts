import { prisma, isDbConfigured } from '@/lib/prisma'
import { resolvePublicAuctionSellerName } from '@/lib/auction-card-seller'
import { buildAuctionListingGallery } from '@/lib/auction-listing-images'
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
  sellerTransferAmountHuf,
  sellerTransferMode,
  shouldAutoCloseReceipt,
  type PayoutDecision,
  type ReceiptOrderSnapshot,
} from '@/lib/auction-receipt-payout'
import { createSellerTransferIfAllowed, getStripeForAuction } from '@/lib/stripe-connect-auction'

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
  chargebackAt: Date | null
  stripeChargeId: string | null
  finalPriceHuf: number
  sellerFeeHuf: number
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
    chargebackAt: order.chargebackAt,
  }
}

function currentTransferMode() {
  return sellerTransferMode({
    secretKey: readEnv('STRIPE_SECRET_KEY'),
    transferTestEnabled: readEnv('AUCTION_CONNECT_TRANSFER_TEST')?.trim().toLowerCase() === 'true',
    destinationAccountId: readEnv('STRIPE_CONNECT_ACCOUNT_ID'),
  })
}

function payoutDecisionFor(order: OrderRow): PayoutDecision {
  return decideSellerPayout({
    order: snapshot(order),
    openDispute: hasOpenDispute(order),
    transferMode: currentTransferMode(),
  })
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
  if (decision.status === 'on_stripe_balance') {
    const stripe = getStripeForAuction()
    let created: { id: string } | { error: string }
    try {
      created = await createSellerTransferIfAllowed({
        mode: 'test',
        client: stripe,
        orderId: order.id,
        amountHuf: sellerTransferAmountHuf(order.finalPriceHuf, order.sellerFeeHuf),
        destinationAccountId: readEnv('STRIPE_CONNECT_ACCOUNT_ID') ?? null,
        chargeId: order.stripeChargeId,
      })
    } catch {
      return { status: 'not_due', reference: null, liveMoneyMoved: false, reason: 'transfer_failed' }
    }
    if ('error' in created) {
      return { status: 'not_due', reference: null, liveMoneyMoved: false, reason: created.error }
    }
    await prisma.auctionOrder.update({
      where: { id: order.id },
      data: {
        payoutStatus: 'on_stripe_balance',
        payoutReference: created.id,
        payoutReleasedAt: new Date(),
      },
    })
    return {
      status: 'on_stripe_balance',
      reference: created.id,
      liveMoneyMoved: false,
      reason: 'on_connected_balance_not_bank',
    }
  }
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
  if (hasOpenDispute(order)) return { ok: false as const, code: 'open_dispute' }
  if (order.receiptDecision === 'accepted' || order.receiptDecision === 'auto_accepted') {
    const payout = await writePayout(
      order,
      decideSellerPayout({
        order: snapshot(order),
        openDispute: hasOpenDispute(order),
        transferMode: currentTransferMode(),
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
  const payout = await writePayout(fresh, payoutDecisionFor(fresh))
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

export async function getAuctionOrderPageForBuyer(orderId: string, buyerUserId: string) {
  if (!isDbConfigured()) return { ok: false as const, code: 'db_not_configured' }
  const order = await prisma.auctionOrder.findFirst({
    where: { id: orderId, buyerUserId },
    include: {
      sellerRating: { select: { id: true } },
      listing: {
        select: {
          id: true,
          title: true,
          coverImage: true,
          images: true,
          currency: true,
          shippingOptions: true,
          sellerProfileId: true,
          seller: {
            select: {
              userId: true,
              displayName: true,
              user: { select: { name: true } },
            },
          },
        },
      },
    },
  })
  if (!order) return { ok: false as const, code: 'not_found' }
  const gallery = buildAuctionListingGallery(order.listing.coverImage, order.listing.images)
  const sellerName =
    resolvePublicAuctionSellerName({
      greetingName: order.listing.seller.user?.name,
      automaticName: order.listing.seller.displayName,
    }) ?? 'Eladó'
  return {
    ok: true as const,
    simulatedDelivery: isSimulatedAuctionDeliveryAllowed(),
    order: {
      id: order.id,
      status: order.status,
      finalPriceHuf: order.finalPriceHuf,
      sellerFeeHuf: order.sellerFeeHuf,
      buyerFeeHuf: order.buyerFeeHuf,
      totalHuf: order.finalPriceHuf + order.buyerFeeHuf,
      paymentProvider: order.paymentProvider,
      buyerUserId: order.buyerUserId,
      deliveredAt: order.deliveredAt?.toISOString() ?? null,
      receiptDeadlineAt: order.receiptDeadlineAt?.toISOString() ?? null,
      receiptDecision: order.receiptDecision,
      payoutStatus: order.payoutStatus,
      buyerConfirmedReceiptAt: order.buyerConfirmedReceiptAt?.toISOString() ?? null,
      sellerRating: order.sellerRating,
      listing: {
        id: order.listing.id,
        title: order.listing.title,
        coverImage: gallery[0] ?? null,
        currency: order.listing.currency,
        shippingOptions: order.listing.shippingOptions,
        sellerProfileId: order.listing.sellerProfileId,
        sellerName,
        seller: { userId: order.listing.seller.userId },
      },
    },
  }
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
      if (
        hasOpenDispute(order) &&
        order.payoutStatus !== 'held' &&
        order.payoutStatus !== 'released_simulated' &&
        order.payoutStatus !== 'on_stripe_balance'
      ) {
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
        transferMode: currentTransferMode(),
      })
    )
    closed += 1
  }
  const retried = await retryFailedAuctionTestTransfers()
  return { closed, held, retried }
}

/** Sikertelen teszt transfer újrapróbálása. Élő kulcs / éles kifizetés nincs. */
export async function retryFailedAuctionTestTransfers(limit = 20) {
  if (!isDbConfigured()) return 0
  if (currentTransferMode() !== 'test') return 0
  const pending = await prisma.auctionOrder.findMany({
    where: {
      status: 'paid',
      receiptDecision: { in: ['accepted', 'auto_accepted'] },
      payoutStatus: 'not_due',
    },
    include: orderInclude,
    take: limit,
    orderBy: { receiptDecidedAt: 'asc' },
  })
  let retried = 0
  for (const order of pending) {
    if (hasOpenDispute(order)) continue
    const decision = payoutDecisionFor(order)
    if (decision.status !== 'on_stripe_balance') continue
    const result = await writePayout(order, decision)
    if (result.status === 'on_stripe_balance') retried += 1
  }
  return retried
}
