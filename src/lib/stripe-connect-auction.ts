import Stripe from 'stripe'
import { readEnv, resolvePublicAppUrl } from '@/lib/bootstrap-auth-env'
import { isRealAuctionPaymentAllowed } from '@/lib/auction-beta'

function getStripe(): Stripe | null {
  const key = readEnv('STRIPE_SECRET_KEY')
  return key ? new Stripe(key) : null
}

export type AuctionCheckoutSessionParams = {
  orderId: string
  amountHuf: number
  applicationFeeHuf: number
  listingTitle: string
  buyerEmail?: string
}

/**
 * Stripe Connect–kész checkout (teszt mód). CONNECTED_ACCOUNT_ID opcionális – ha nincs,
 * platform Checkout session (fee metadata) – éles Connected Account csak jóváhagyás után.
 */
export async function createAuctionCheckoutSession(
  params: AuctionCheckoutSessionParams
): Promise<{ url: string } | { error: string }> {
  if (!isRealAuctionPaymentAllowed()) {
    return { error: 'auction_payments_disabled' }
  }
  const stripe = getStripe()
  if (!stripe) return { error: 'stripe_not_configured' }

  const connectedAccount = readEnv('STRIPE_CONNECT_ACCOUNT_ID')
  const baseUrl = resolvePublicAppUrl()

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      price_data: {
        currency: 'huf',
        unit_amount: params.amountHuf,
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
      success_url: `${baseUrl}/profil/aukcio/vasarlas?success=1&orderId=${encodeURIComponent(params.orderId)}`,
      cancel_url: `${baseUrl}/profil/aukcio/vasarlas?cancelled=1`,
      metadata: {
        auctionOrderId: params.orderId,
        applicationFeeHuf: String(params.applicationFeeHuf),
      },
      ...(connectedAccount
        ? {
            payment_intent_data: {
              application_fee_amount: params.applicationFeeHuf,
              transfer_data: { destination: connectedAccount },
            },
          }
        : {}),
    })
    if (!session.url) return { error: 'stripe_session_failed' }
    return { url: session.url }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'stripe_session_failed' }
  }
}