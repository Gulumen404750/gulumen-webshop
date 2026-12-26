/**
 * Shop Stripe refund / dispute: loyalty qualifying count and earned points.
 * Redeemed points and coupons stay consumed (existing business rule).
 */
import { prisma, isDbConfigured } from '@/lib/prisma'
import { getOrderByPaymentIntentId, setOrderCountedForLoyalty } from '@/lib/orders'
import { decrementQualifyingOrder } from '@/lib/loyalty'
import { applyPointDelta } from '@/lib/gamification/point-ledger'
import { POINT_TX_TYPES } from '@/lib/gamification/constants'
import { stripeRefundCoversAmountPaid } from '@/lib/checkout-payment-methods'

export async function applyShopChargeRefunded(params: {
  paymentIntentId: string
  amountRefunded: number
  currency: string
}): Promise<void> {
  const order = await getOrderByPaymentIntentId(params.paymentIntentId)
  if (!order) return

  if (isDbConfigured()) {
    await prisma.order.update({
      where: { id: order.id },
      data: {
        refundedAmount: params.amountRefunded,
        refundStatus: 'refunded',
      },
    })
  }

  const amountPaid = order.amountPaid ?? 0
  const isFullRefund = stripeRefundCoversAmountPaid({
    amountPaid,
    amountRefunded: params.amountRefunded,
    currency: params.currency || order.currencyPaid || 'huf',
  })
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
      try {
        await applyPointDelta({
          userId: order.userId,
          delta: -earnedDelta,
          type: POINT_TX_TYPES.REVERSAL,
          idempotencyKey: `reversal:purchase-earn:${order.id}`,
          reason: 'Full refund',
          referenceType: 'order',
          referenceId: order.id,
        })
      } catch (err) {
        console.error('[shop-payment-refund] earned points reversal failed', order.id, err)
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
