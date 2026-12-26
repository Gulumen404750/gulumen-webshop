/**
 * Aukciós Stripe Checkout webhook. Csak akkor ír paid státuszt, ha
 * isRealAuctionPaymentAllowed() igaz. Éles kulcs / AUCTION_LIVE_PAYMENTS nélkül no-op.
 */
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isRealAuctionPaymentAllowed } from '@/lib/auction-beta'
import { stripeCheckoutAmountMatches, toStripeUnitAmount } from '@/lib/checkout-payment-methods'
import { logger } from '@/lib/logger'

export async function applyAuctionCheckoutSessionPaid(params: {
  auctionOrderId: string
  amountTotal: number
  currency: string
  paymentIntentId?: string | null
}): Promise<{ handled: boolean; paid: boolean }> {
  if (!isRealAuctionPaymentAllowed()) {
    return { handled: true, paid: false }
  }
  if (!isDbConfigured()) return { handled: false, paid: false }

  const order = await prisma.auctionOrder.findUnique({ where: { id: params.auctionOrderId } })
  if (!order) return { handled: true, paid: false }
  if (order.status === 'paid') return { handled: true, paid: true }
  if (order.status !== 'pending_payment') return { handled: true, paid: false }

  const expectedHuf = order.finalPriceHuf + order.buyerFeeHuf
  const currency = (params.currency || 'huf').toLowerCase()
  const expectedAmount = toStripeUnitAmount(expectedHuf, currency === 'eur' ? 'eur' : 'huf')
  if (
    !stripeCheckoutAmountMatches({
      amountTotal: params.amountTotal,
      currency,
      expectedAmount,
      expectedCurrency: currency === 'eur' ? 'eur' : 'huf',
    })
  ) {
    logger.error(
      { auctionOrderId: order.id, amountTotal: params.amountTotal, expectedAmount, currency },
      'auction stripe webhook amount mismatch'
    )
    return { handled: true, paid: false }
  }

  const updated = await prisma.auctionOrder.updateMany({
    where: { id: order.id, status: 'pending_payment' },
    data: {
      status: 'paid',
      paymentProvider: 'stripe',
    },
  })
  return { handled: true, paid: updated.count > 0 }
}
