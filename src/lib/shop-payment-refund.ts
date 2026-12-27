/**
 * Shop Stripe refund / dispute: loyalty qualifying count and earned points.
 * Redeemed points and coupons stay consumed (existing business rule).
 */
import { prisma, isDbConfigured } from '@/lib/prisma'
import { getOrderByPaymentIntentId, setOrderCountedForLoyalty } from '@/lib/orders'
import { decrementQualifyingOrder } from '@/lib/loyalty'
import { clawBackPoints } from '@/lib/gamification/point-ledger'
import { POINT_TX_TYPES } from '@/lib/gamification/constants'
import {
  stripeRefundCoversAmountPaid,
  stripeRefundedAmountInPaidUnits,
} from '@/lib/checkout-payment-methods'
import { logger } from '@/lib/logger'

export async function applyShopChargeRefunded(params: {
  paymentIntentId: string
  amountRefunded: number
  currency: string
  chargeAmount?: number | null
}): Promise<void> {
  const order = await getOrderByPaymentIntentId(params.paymentIntentId)
  if (!order) return

  const amountPaid = order.amountPaid ?? 0
  const refundedPaidUnits = stripeRefundedAmountInPaidUnits({
    amountPaid,
    amountRefunded: params.amountRefunded,
    currency: params.currency || order.currencyPaid || 'huf',
    chargeAmount: params.chargeAmount,
  })
  const isFullRefund = stripeRefundCoversAmountPaid({
    amountPaid,
    amountRefunded: params.amountRefunded,
    currency: params.currency || order.currencyPaid || 'huf',
    chargeAmount: params.chargeAmount,
  })
  const refundStatus = isFullRefund ? 'full' : refundedPaidUnits > 0 ? 'partial' : 'none'

  if (isDbConfigured()) {
    await prisma.order.update({
      where: { id: order.id },
      data: {
        refundedAmount: refundedPaidUnits,
        refundStatus,
      },
    })
  }

  if (!isFullRefund) return

  if (order.countedForLoyalty && order.customerEmail) {
    await decrementQualifyingOrder(order.customerEmail)
    await setOrderCountedForLoyalty(order.id, false)
  }

  if (order.userId && isDbConfigured()) {
    const earned = await prisma.pointTransaction.findFirst({
      where: {
        userId: order.userId,
        type: POINT_TX_TYPES.PURCHASE_EARN,
        referenceId: order.id,
      },
      select: { delta: true },
    })
    const earnedDelta = earned?.delta ?? 0
    if (earnedDelta > 0) {
      const result = await clawBackPoints({
        userId: order.userId,
        amount: earnedDelta,
        idempotencyKey: `reversal:purchase-earn:${order.id}`,
        reason: 'Full refund',
        referenceType: 'order',
        referenceId: order.id,
      })
      if (result.debtAdded > 0) {
        logger.error(
          {
            orderId: order.id,
            userId: order.userId,
            earnedDelta,
            deducted: result.deducted,
            debtAdded: result.debtAdded,
          },
          'shop-payment-refund: earned points clawback recorded as point debt'
        )
      }
    }
  }
}

export async function applyShopChargeDispute(params: {
  paymentIntentId: string
  disputeId: string
}): Promise<void> {
  const order = await getOrderByPaymentIntentId(params.paymentIntentId)
  if (!order || !isDbConfigured()) return
  await prisma.order.update({
    where: { id: order.id },
    data: { refundStatus: `dispute:${params.disputeId}` },
  })
}
