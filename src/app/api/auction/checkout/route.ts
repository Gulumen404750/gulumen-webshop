import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { prisma, isDbConfigured } from '@/lib/prisma'

/**
 * Aukciós megnyert tétel fizetése – külön a shop POST /api/checkout-tól.
 * Éles Stripe/Connect integráció csak tulajdonosi jóváhagyással.
 */
import { blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'
import { canUseAuctionPreview } from '@/lib/auction-access'
import { readEnv } from '@/lib/bootstrap-auth-env'

export async function POST(request: Request) {
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const body = (await request.json().catch(() => null)) as { orderId?: string } | null
  const orderId = body?.orderId
  if (!orderId) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const order = await prisma.auctionOrder.findFirst({
    where: { id: orderId, buyerUserId: userId, status: 'pending_payment' },
    include: { listing: { select: { title: true } } },
  })
  if (!order) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const totalHuf = order.finalPriceHuf + order.buyerFeeHuf
  const { createAuctionCheckoutSession } = await import('@/lib/stripe-connect-auction')
  const checkout = await createAuctionCheckoutSession({
    orderId: order.id,
    amountHuf: totalHuf,
    applicationFeeHuf: order.sellerFeeHuf + order.buyerFeeHuf,
    listingTitle: order.listing.title,
    buyerEmail: session.email,
  })

  const simulateAllowed =
    readEnv('AUCTION_SIMULATED_PAYMENTS') !== 'false' && canUseAuctionPreview(session)
  if ('error' in checkout && simulateAllowed) {
    await prisma.auctionOrder.update({
      where: { id: order.id },
      data: { status: 'paid' },
    })
    return NextResponse.json({
      ok: true,
      orderId: order.id,
      simulated: true,
      finalPriceHuf: order.finalPriceHuf,
      sellerFeeHuf: order.sellerFeeHuf,
      buyerFeeHuf: order.buyerFeeHuf,
      paymentProvider: 'simulated',
      message: 'Tulajdonosi teszt: szimulált fizetés – nem valódi Stripe tranzakció.',
    })
  }

  if ('error' in checkout) {
    return NextResponse.json(
      {
        ok: false,
        code: checkout.error,
        orderId: order.id,
        finalPriceHuf: order.finalPriceHuf,
        sellerFeeHuf: order.sellerFeeHuf,
        buyerFeeHuf: order.buyerFeeHuf,
        note:
          checkout.error === 'stripe_not_configured'
            ? 'STRIPE_SECRET_KEY hiányzik – tesztkörnyezetben állítsd be sk_test kulccsal.'
            : undefined,
      },
      { status: checkout.error === 'stripe_not_configured' ? 503 : 502 }
    )
  }

  return NextResponse.json({
    ok: true,
    orderId: order.id,
    checkoutUrl: checkout.url,
    finalPriceHuf: order.finalPriceHuf,
    sellerFeeHuf: order.sellerFeeHuf,
    buyerFeeHuf: order.buyerFeeHuf,
    paymentProvider: 'stripe',
  })
}