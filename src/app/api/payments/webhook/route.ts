import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import {
  getPaymentTransactionById,
  claimPaymentTransactionStatus,
} from '@/lib/payment-transactions'
import { getOrderById, setOrderPaid, attachOrderPaymentDetails } from '@/lib/orders'
import { markReservationsPaidByOrderId } from '@/lib/reservations'
import { maybeSendOrderGroupConfirmationEmail } from '@/lib/order-email'
import { finalizeOrderRewards } from '@/lib/checkout-rewards'
import { clearUserCartSnapshot } from '@/lib/cart-snapshot'
import { cancelPendingOrderWithStockRestore } from '@/lib/stuck-payments'
import type { PaymentTransactionStatus } from '@/lib/payment-transactions'
import { secureCompare } from '@/lib/secure-compare'
import { dispatchProductionJobForPaidOrder } from '@/lib/production-dispatch'
import {
  stripeAmountPaidForStorage,
  stripeCheckoutAmountMatches,
} from '@/lib/checkout-payment-methods'

/**
 * Provider-független payment webhook váz + Stripe webhook (checkout.session.completed).
 *
 * Stripe: stripe-signature header + STRIPE_WEBHOOK_SECRET – constructEvent.
 * Egyéb provider (Dummy, Barion): PAYMENTS_WEBHOOK_SECRET + X-Webhook-Secret header.
 *
 * Generic body: { provider, transactionId, status, providerRef? }
 * status: succeeded | failed | cancelled | pending
 *
 * Státuszváltás: claimPaymentTransactionStatus (atomi CAS) – multi-instance alatt
 * csak egy példány futtatja a side-effecteket.
 */
const MAX_BODY_SIZE = 64 * 1024

const webhookBodySchema = {
  parse(body: unknown): { provider: string; transactionId: string; status: string; providerRef?: string } | null {
    if (!body || typeof body !== 'object') return null
    const o = body as Record<string, unknown>
    const provider = typeof o.provider === 'string' ? o.provider : null
    const transactionId = typeof o.transactionId === 'string' ? o.transactionId : null
    const status = typeof o.status === 'string' ? o.status : null
    const providerRef = typeof o.providerRef === 'string' ? o.providerRef : undefined
    if (!provider || !transactionId || !status) return null
    return { provider, transactionId, status, providerRef }
  },
}

function getStripeWebhookConfig(): { stripe: Stripe; webhookSecret: string } | null {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim()
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim()
  if (!secretKey || !webhookSecret) return null
  return { stripe: new Stripe(secretKey), webhookSecret }
}

async function applyTransactionOutcome(
  transactionId: string,
  newTxStatus: PaymentTransactionStatus,
  providerRef?: string,
  customerEmail?: string | null,
  paymentMeta?: {
    stripeSessionId?: string
    amountPaid?: number
    currencyPaid?: string
    webhookEventId?: string
  }
): Promise<void> {
  const claim = await claimPaymentTransactionStatus(transactionId, newTxStatus, providerRef)
  if (!claim.tx) {
    console.debug('[payments/webhook] Transaction not found', transactionId)
    return
  }

  // Idempotens újrapróba vagy vesztes race: side-effect NEM fut újra
  if (!claim.claimed) {
    console.debug('[payments/webhook] Transaction claim skipped', {
      transactionId,
      target: newTxStatus,
      current: claim.tx.status,
      alreadyInStatus: claim.alreadyInStatus,
    })
    // Ha már succeeded, a félbemaradt reward / e-mail lépéseket újrapróbáljuk.
    if (newTxStatus === 'succeeded' && claim.alreadyInStatus) {
      try {
        const pendingOrder = await getOrderById(claim.tx.orderId)
        if (pendingOrder && (pendingOrder.status === 'payment_pending' || pendingOrder.status === 'pending')) {
          await setOrderPaid({
            orderId: pendingOrder.id,
            stripeSessionId: paymentMeta?.stripeSessionId ?? pendingOrder.stripeSessionId ?? '',
            paymentIntentId: providerRef,
            amountPaid: paymentMeta?.amountPaid ?? pendingOrder.totalHuf,
            currencyPaid: paymentMeta?.currencyPaid ?? pendingOrder.currency,
            webhookEventId: paymentMeta?.webhookEventId,
            customerEmail: customerEmail ?? pendingOrder.customerEmail ?? undefined,
            nextStatus: claim.tx.mode === 'capture' ? 'paid' : 'sourcing_pending',
          })
        }
      } catch (err) {
        console.error('[payments/webhook] setOrderPaid retry failed', claim.tx.orderId, err)
      }
      try {
        await finalizeOrderRewards(claim.tx.orderId)
      } catch (err) {
        console.error('[payments/webhook] finalizeOrderRewards retry failed', claim.tx.orderId, err)
      }
      try {
        const emailResult = await maybeSendOrderGroupConfirmationEmail(
          claim.tx.orderId,
          customerEmail ?? null
        )
        if (!emailResult.ok) {
          console.error(
            '[payments/webhook] Order confirmation retry failed:',
            emailResult.error
          )
        } else if (emailResult.sent) {
          console.info('[payments/webhook] Order confirmation sent on retry', claim.tx.orderId)
        }
      } catch (emailErr) {
        console.error('[payments/webhook] Order confirmation retry error:', emailErr)
      }
    }
    return
  }

  const tx = claim.tx
  const order = await getOrderById(tx.orderId)
  if (!order) {
    console.debug('[payments/webhook] Order not found for tx', tx.orderId)
    return
  }

  if (newTxStatus === 'succeeded') {
    const paidResult = await setOrderPaid({
      orderId: order.id,
      stripeSessionId: paymentMeta?.stripeSessionId ?? order.stripeSessionId ?? '',
      paymentIntentId: providerRef,
      amountPaid: paymentMeta?.amountPaid ?? order.totalHuf,
      currencyPaid: paymentMeta?.currencyPaid ?? order.currency,
      webhookEventId: paymentMeta?.webhookEventId,
      customerEmail: customerEmail ?? order.customerEmail ?? undefined,
      nextStatus: tx.mode === 'capture' ? 'paid' : 'sourcing_pending',
    })
    if (paidResult.latePayment) {
      console.warn('[payments/webhook] Late payment on terminal order', order.id)
      return
    }
    if (tx.mode === 'capture') {
      console.info('[payments/webhook] Order marked paid (capture)', order.id)
    } else {
      console.info('[payments/webhook] Order marked sourcing_pending (authorize)', order.id)
    }

    try {
      await attachOrderPaymentDetails(order.id, {
        stripeSessionId: paymentMeta?.stripeSessionId,
        paymentIntentId: providerRef,
        amountPaid: paymentMeta?.amountPaid,
        currencyPaid: paymentMeta?.currencyPaid,
        customerEmail: customerEmail ?? order.customerEmail,
        webhookEventId: paymentMeta?.webhookEventId,
      })
    } catch (err) {
      console.error('[payments/webhook] attachOrderPaymentDetails failed', order.id, err)
    }

    await markReservationsPaidByOrderId(order.id)

    // Kuponok érvénytelenítése + pontlevonás (capture és authorize esetén is)
    try {
      await finalizeOrderRewards(order.id)
    } catch (err) {
      console.error('[payments/webhook] finalizeOrderRewards failed', order.id, err)
    }

    if (order.userId) {
      await clearUserCartSnapshot(order.userId, { force: true })
    }

    try {
      const emailResult = await maybeSendOrderGroupConfirmationEmail(
        order.id,
        customerEmail ?? order.customerEmail ?? null
      )
      if (!emailResult.ok) {
        console.error('[payments/webhook] Order confirmation email failed:', emailResult.error)
      } else if (emailResult.skipped) {
        console.warn('[payments/webhook] Order confirmation skipped (Resend not configured)')
      } else if (emailResult.sent) {
        console.info('[payments/webhook] Order confirmation email sent', order.id)
      }
    } catch (emailErr) {
      console.error('[payments/webhook] Order confirmation email error (webhook still 200):', emailErr)
    }

    try {
      await dispatchProductionJobForPaidOrder(order.id)
    } catch (prodErr) {
      console.error('[payments/webhook] production job failed', order.id, prodErr)
    }
  } else if (newTxStatus === 'failed' || newTxStatus === 'cancelled') {
    // CAS cancel + in_stock restore (capture) / reservation cancel (authorize).
    // Korábban csak authorize ágon volt reservation cleanup, a készlet pedig beragadt.
    const result = await cancelPendingOrderWithStockRestore(order)
    if (!result.cancelled) {
      console.debug('[payments/webhook] Cancel skipped; order no longer pending', order.id)
    }
    console.debug('[payments/webhook] Order marked cancelled', {
      orderId: order.id,
      stockRestored: result.stockRestored,
      reservationsCanceled: result.reservationsCanceled,
    })
  }
}

async function handleStripeWebhook(request: Request, signature: string): Promise<NextResponse> {
  const stripeConfig = getStripeWebhookConfig()
  if (!stripeConfig) {
    console.error('[payments/webhook] STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET not configured')
    return NextResponse.json({ error: 'Stripe webhook not configured' }, { status: 503 })
  }
  const { stripe, webhookSecret } = stripeConfig

  let body: string
  try {
    body = await request.text()
    if (body.length > MAX_BODY_SIZE) {
      return NextResponse.json({ error: 'Bad request' }, { status: 400 })
    }
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    console.error('[payments/webhook] Stripe signature verification failed:', message)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (event.type === 'checkout.session.expired') {
    const session = event.data.object as Stripe.Checkout.Session
    const transactionId = session.metadata?.transactionId
    if (transactionId) {
      await applyTransactionOutcome(transactionId, 'cancelled', session.id)
    }
    return NextResponse.json({ received: true })
  }

  if (
    event.type === 'checkout.session.completed' ||
    event.type === 'checkout.session.async_payment_succeeded'
  ) {
    const sessionPeek = event.data.object as Stripe.Checkout.Session
    const auctionOrderId = sessionPeek.metadata?.auctionOrderId
    if (auctionOrderId) {
      const { applyAuctionCheckoutSessionPaid } = await import('@/lib/auction-stripe-webhook')
      await applyAuctionCheckoutSessionPaid({
        auctionOrderId,
        amountTotal: sessionPeek.amount_total ?? 0,
        currency: sessionPeek.currency ?? 'huf',
        paymentIntentId:
          typeof sessionPeek.payment_intent === 'string'
            ? sessionPeek.payment_intent
            : sessionPeek.payment_intent?.id,
      })
      return NextResponse.json({ received: true })
    }
    const session = event.data.object as Stripe.Checkout.Session
    const transactionId = session.metadata?.transactionId
    if (!transactionId) {
      console.debug('[payments/webhook] checkout.session paid: missing metadata.transactionId')
      return NextResponse.json({ received: true })
    }

    const tx = await getPaymentTransactionById(transactionId)
    if (!tx) {
      console.debug('[payments/webhook] Transaction not found', transactionId)
      return NextResponse.json({ received: true })
    }

    // Már succeeded: ne claimeljünk újra, de az e-mailt mindig próbáljuk (Resend retry).
    if (tx.status === 'succeeded') {
      const customerEmail =
        session.customer_details?.email ?? session.customer_email ?? null
      try {
        await finalizeOrderRewards(tx.orderId)
      } catch (err) {
        console.error('[payments/webhook] finalizeOrderRewards retry (already succeeded) failed', tx.orderId, err)
      }
      try {
        const emailResult = await maybeSendOrderGroupConfirmationEmail(
          tx.orderId,
          customerEmail
        )
        if (!emailResult.ok) {
          console.error(
            '[payments/webhook] Order confirmation retry (already succeeded) failed:',
            emailResult.error
          )
        } else if (emailResult.sent) {
          console.info(
            '[payments/webhook] Order confirmation sent on Stripe retry',
            tx.orderId
          )
        } else if (emailResult.skipped) {
          console.warn(
            '[payments/webhook] Order confirmation skipped on retry (Resend not configured)',
            tx.orderId
          )
        }
      } catch (emailErr) {
        console.error(
          '[payments/webhook] Order confirmation retry error (already succeeded):',
          emailErr
        )
      }
      return NextResponse.json({ received: true })
    }

    const amountTotal = session.amount_total ?? 0
    const currency = (session.currency ?? 'huf').toLowerCase()
    if (
      !stripeCheckoutAmountMatches({
        amountTotal,
        currency,
        expectedAmount: tx.amount,
        expectedCurrency: tx.currency,
      })
    ) {
      console.error('[payments/webhook] checkout.session.completed: amount/currency mismatch', {
        transactionId,
        amountTotal,
        expectedAmount: tx.amount,
        currency,
        expectedCurrency: tx.currency,
      })
      await applyTransactionOutcome(transactionId, 'failed', session.id)
      return NextResponse.json({ received: true })
    }

    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id

    if (!paymentIntentId) {
      console.error('[payments/webhook] checkout.session.completed: missing payment_intent')
      return NextResponse.json({ received: true })
    }

    if (tx.mode === 'capture') {
      if (session.payment_status !== 'paid') {
        console.warn('[payments/webhook] capture: payment_status !== paid', {
          transactionId,
          payment_status: session.payment_status,
        })
        return NextResponse.json({ received: true })
      }
    } else {
      const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)
      if (paymentIntent.status !== 'requires_capture' && paymentIntent.status !== 'succeeded') {
        console.warn('[payments/webhook] authorize: unexpected payment intent status', {
          transactionId,
          status: paymentIntent.status,
        })
        return NextResponse.json({ received: true })
      }
    }

    const customerEmail =
      session.customer_details?.email ?? session.customer_email ?? null

    await applyTransactionOutcome(transactionId, 'succeeded', paymentIntentId, customerEmail, {
      stripeSessionId: session.id,
      amountPaid: stripeAmountPaidForStorage(amountTotal, currency),
      currencyPaid: currency,
      webhookEventId: event.id,
    })
    return NextResponse.json({ received: true })
  }

  if (event.type === 'checkout.session.async_payment_failed') {
    const session = event.data.object as Stripe.Checkout.Session
    const transactionId = session.metadata?.transactionId
    if (transactionId) {
      await applyTransactionOutcome(transactionId, 'failed', session.id)
    }
    return NextResponse.json({ received: true })
  }

  if (event.type === 'charge.refunded') {
    const charge = event.data.object as Stripe.Charge
    const paymentIntentId =
      typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id
    if (paymentIntentId) {
      const { applyShopChargeRefunded } = await import('@/lib/shop-payment-refund')
      await applyShopChargeRefunded({
        paymentIntentId,
        amountRefunded: charge.amount_refunded ?? 0,
        currency: charge.currency || 'huf',
        chargeAmount: charge.amount ?? null,
      })
    }
    return NextResponse.json({ received: true })
  }

  if (event.type === 'charge.dispute.created' || event.type === 'charge.dispute.closed') {
    const dispute = event.data.object as Stripe.Dispute
    const paymentIntentId =
      typeof dispute.payment_intent === 'string'
        ? dispute.payment_intent
        : dispute.payment_intent?.id
    if (paymentIntentId) {
      const { applyShopChargeDispute } = await import('@/lib/shop-payment-refund')
      await applyShopChargeDispute({ paymentIntentId, disputeId: dispute.id })
    }
    return NextResponse.json({ received: true })
  }

  return NextResponse.json({ received: true })
}

async function handleGenericWebhook(request: Request): Promise<NextResponse> {
  const secret = process.env.PAYMENTS_WEBHOOK_SECRET
  if (!secret) {
    console.error('[payments/webhook] PAYMENTS_WEBHOOK_SECRET not configured')
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 503 })
  }
  const provided = request.headers.get('x-webhook-secret')
  if (!secureCompare(provided, secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let body: unknown
  try {
    const raw = await request.text()
    if (raw.length > MAX_BODY_SIZE) {
      return NextResponse.json({ error: 'Bad request' }, { status: 400 })
    }
    body = JSON.parse(raw)
  } catch {
    console.debug('[payments/webhook] Invalid JSON')
    return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  }

  const parsed = webhookBodySchema.parse(body)
  if (!parsed) {
    console.debug('[payments/webhook] Missing provider, transactionId or status')
    return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  }

  const { transactionId, status, providerRef, provider } = parsed

  const tx = await getPaymentTransactionById(transactionId)
  if (!tx) {
    return NextResponse.json({ error: 'Transaction not found' }, { status: 404 })
  }
  if (tx.provider !== provider) {
    console.error('[payments/webhook] provider mismatch', {
      transactionId,
      expected: tx.provider,
      got: provider,
    })
    return NextResponse.json({ error: 'Provider mismatch' }, { status: 400 })
  }

  const newTxStatus: PaymentTransactionStatus =
    status === 'succeeded'
      ? 'succeeded'
      : status === 'failed' || status === 'cancelled'
        ? status
        : 'pending'

  await applyTransactionOutcome(transactionId, newTxStatus, providerRef)
  return NextResponse.json({ received: true })
}

export async function POST(request: Request) {
  const stripeSignature = request.headers.get('stripe-signature')

  try {
    if (stripeSignature) {
      return await handleStripeWebhook(request, stripeSignature)
    }
    return await handleGenericWebhook(request)
  } catch (err) {
    console.error('[payments/webhook]', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
