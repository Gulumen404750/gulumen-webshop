import { Prisma } from '@prisma/client'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { markReservationsPaidByOrderId } from '@/lib/reservations'
import { maybeSendOrderGroupConfirmationEmail } from '@/lib/order-email'
import { finalizeOrderRewards } from '@/lib/checkout-rewards'
import { clearUserCartSnapshot } from '@/lib/cart-snapshot'
import { dispatchProductionJobForPaidOrder } from '@/lib/production-dispatch'
import { enqueueOrderForPrintingSafe } from '@/lib/print-queue/enqueue'
import { getOrderById, setOrderPaid } from '@/lib/orders'
import { appendTreasuryOnPaid } from '@/lib/coingate/treasury'
import {
  isCoingatePaidStatus,
  normalizeCoingateStatus,
  type CoingateWebhookPayload,
} from '@/lib/coingate/webhook-parse'
import { logger } from '@/lib/logger'

type CryptoPaymentRow = {
  id: string
  orderId: string
  status: string
  priceAmountHuf: number
  payCurrency: string
  providerOrderId: string
}

function payAmountToDecimal(raw: unknown): Prisma.Decimal | null {
  if (raw == null) return null
  const s = String(raw).trim()
  if (!s) return null
  try {
    return new Prisma.Decimal(s)
  } catch {
    return null
  }
}

/** Webhook / státusz szinkron: CryptoPayment frissítés + paid mellékhatások. */
export async function applyCoingatePaymentUpdate(params: {
  payment: CryptoPaymentRow
  newStatus: string
  payload: CoingateWebhookPayload
  payAmount?: unknown
  txHash?: string | null
}): Promise<{ treasury: { ledgerCreated: boolean; rateLogCreated: boolean } | null }> {
  if (!isDbConfigured()) {
    return { treasury: null }
  }

  const normalized = normalizeCoingateStatus(params.newStatus)
  const wasPaid = normalizeCoingateStatus(params.payment.status) === 'paid'
  const nowPaid = isCoingatePaidStatus(normalized)

  let treasuryResult: { ledgerCreated: boolean; rateLogCreated: boolean } | null = null

  await prisma.$transaction(async (tx) => {
    const payDecimal = payAmountToDecimal(params.payAmount ?? params.payload.pay_amount)

    await tx.cryptoPayment.update({
      where: { id: params.payment.id },
      data: {
        status: normalized,
        ...(payDecimal ? { payAmount: payDecimal } : {}),
        ...(params.txHash ? { txHash: params.txHash } : {}),
        rawPayload: params.payload as Prisma.InputJsonValue,
      },
    })

    if (nowPaid && !wasPaid) {
      treasuryResult = await appendTreasuryOnPaid(tx, {
        orderId: params.payment.orderId,
        salePriceHuf: params.payment.priceAmountHuf,
        asset: params.payment.payCurrency,
        payAmountStr:
          params.payAmount != null
            ? String(params.payAmount)
            : params.payload.pay_amount != null
              ? String(params.payload.pay_amount)
              : null,
        providerOrderId: params.payment.providerOrderId,
        chainTxHash: params.txHash,
        webhookPayload: params.payload,
      })
    }
  })

  if (nowPaid && !wasPaid) {
    const order = await getOrderById(params.payment.orderId)
    if (order && order.status !== 'paid') {
      const paid = await setOrderPaid({
        orderId: params.payment.orderId,
        stripeSessionId: `coingate:${params.payment.providerOrderId}`,
        amountPaid: params.payment.priceAmountHuf,
        currencyPaid: 'huf',
        webhookEventId: `coingate:${params.payment.providerOrderId}:paid`,
        customerEmail: order.customerEmail,
      })
      if (!paid.latePayment && paid.order) {
        try {
          await markReservationsPaidByOrderId(params.payment.orderId)
          await finalizeOrderRewards(params.payment.orderId)
          if (order.userId) {
            await clearUserCartSnapshot(order.userId)
          }
          await maybeSendOrderGroupConfirmationEmail(
            params.payment.orderId,
            order.customerEmail ?? null
          )
          await dispatchProductionJobForPaidOrder(params.payment.orderId)
          await enqueueOrderForPrintingSafe(params.payment.orderId)
        } catch (err) {
          logger.error({ err, orderId: params.payment.orderId }, 'CoinGate paid mellékhatás hiba')
        }
      }
    }
  }

  return { treasury: treasuryResult }
}