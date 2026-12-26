import Stripe from 'stripe'
import { readEnv, resolvePublicAppUrl } from '@/lib/bootstrap-auth-env'
import { isRealAuctionPaymentAllowed } from '@/lib/auction-beta'
import {
  auctionSeparateChargeIntentData,
  type SellerTransferMode,
} from '@/lib/auction-receipt-payout'
import { toStripeUnitAmount } from '@/lib/checkout-payment-methods'

function getStripe(): Stripe | null {
  const key = readEnv('STRIPE_SECRET_KEY')
  return key ? new Stripe(key) : null
}

export function getStripeForAuction(): SellerTransferClient | null {
  const key = readEnv('STRIPE_SECRET_KEY') ?? ''
  if (!key.startsWith('sk_test_')) return null
  return new Stripe(key) as unknown as SellerTransferClient
}

export type AuctionCheckoutSessionParams = {
  orderId: string
  amountHuf: number
  applicationFeeHuf: number
  listingTitle: string
  buyerEmail?: string
}

/**
 * Separate charge: a vevő a platformnak fizet. Destination charge nincs, az eladó ekkor nem kap pénzt.
 * Éles kulccsal a session létrehozása is leáll, amíg nincs külön jóváhagyás.
 */
export async function createAuctionCheckoutSession(
  params: AuctionCheckoutSessionParams
): Promise<{ url: string } | { error: string }> {
  if (!isRealAuctionPaymentAllowed()) {
    return { error: 'auction_payments_disabled' }
  }
  const stripe = getStripe()
  if (!stripe) return { error: 'stripe_not_configured' }
  const secret = readEnv('STRIPE_SECRET_KEY') ?? ''
  if (secret.startsWith('sk_live_')) return { error: 'live_charge_not_approved' }

  const baseUrl = resolvePublicAppUrl()
  const intent = auctionSeparateChargeIntentData(params.orderId)

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      price_data: {
        currency: 'huf',
        unit_amount: toStripeUnitAmount(params.amountHuf, 'huf'),
        product_data: { name: params.listingTitle.slice(0, 120) },
      },
      quantity: 1,
    },
  ]

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: lineItems,
      customer_email: params.buyerEmail,
      success_url: `${baseUrl}/profil/aukcio/vasarlas/${encodeURIComponent(params.orderId)}`,
      cancel_url: `${baseUrl}/profil/aukcio/vasarlas/${encodeURIComponent(params.orderId)}`,
      metadata: {
        ...intent.metadata,
        applicationFeeHuf: String(params.applicationFeeHuf),
      },
      payment_intent_data: {
        metadata: intent.metadata,
      },
    })
    if (!session.url) return { error: 'stripe_session_failed' }
    return { url: session.url }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'stripe_session_failed' }
  }
}

export type SellerTransferClient = {
  transfers: {
    create: (
      params: {
        amount: number
        currency: 'huf'
        destination: string
        source_transaction?: string
        metadata: Record<string, string>
      },
      options: { idempotencyKey: string }
    ) => Promise<{ id: string }>
  }
}

/** Egy rendelés, egy teszt-transfer. Éles módban és flag nélkül nem hív Stripe-ot. */
export async function createSellerTransferIfAllowed(input: {
  mode: SellerTransferMode
  client: SellerTransferClient | null
  orderId: string
  amountHuf: number
  destinationAccountId: string | null
  chargeId?: string | null
}): Promise<{ id: string } | { error: string }> {
  if (input.mode !== 'test') return { error: input.mode === 'live_blocked' ? 'live_key_blocked' : 'transfer_not_enabled' }
  if (!input.client || !input.destinationAccountId || input.amountHuf < 1) {
    return { error: 'transfer_not_configured' }
  }
  const transfer = await input.client.transfers.create(
    {
      amount: toStripeUnitAmount(input.amountHuf, 'huf'),
      currency: 'huf',
      destination: input.destinationAccountId,
      ...(input.chargeId ? { source_transaction: input.chargeId } : {}),
      metadata: { auctionOrderId: input.orderId, flow: 'separate_charges_and_transfers' },
    },
    { idempotencyKey: `auction-seller-transfer:${input.orderId}` }
  )
  return { id: transfer.id }
}