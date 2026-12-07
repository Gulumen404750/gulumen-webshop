import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { prisma, isDbConfigured } from '@/lib/prisma'

/**
 * Aukciós megnyert tétel fizetése – külön a shop POST /api/checkout-tól.
 * Éles Stripe/Connect integráció csak tulajdonosi jóváhagyással.
 */
import { blockAuctionActionWithoutTerms, blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'
import { canUseAuctionPreview } from '@/lib/auction-access'
import {
  isAuctionBetaMode,
  isAuctionSimulatedPaymentAllowed,
  isRealAuctionPaymentAllowed,
} from '@/lib/auction-beta'

export async function POST(request: Request) {
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const termsBlock = await blockAuctionActionWithoutTerms(userId)
  if (termsBlock) return termsBlock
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
  const betaMode = isAuctionBetaMode()
  const simulateAllowed =
    isAuctionSimulatedPaymentAllowed() && (betaMode || canUseAuctionPreview(session))

  if (betaMode || !isRealAuctionPaymentAllowed()) {
    if (!simulateAllowed) {
      return NextResponse.json(
        {
          ok: false,
          code: 'payments_disabled',
          message: 'Aukciós fizetés béta alatt nem érhető el – szimulált mód kikapcsolva.',
        },
        { status: 503 }
      )
    }
    await prisma.auctionOrder.update({
      where: { id: order.id },
      data: { status: 'paid', paymentProvider: 'simulated', isBetaTest: true },
    })
    return NextResponse.json({
      ok: true,
      orderId: order.id,
      simulated: true,
      finalPriceHuf: order.finalPriceHuf,
      sellerFeeHuf: order.sellerFeeHuf,
      buyerFeeHuf: order.buyerFeeHuf,
      paymentProvider: 'simulated',
      message: betaMode
        ? 'Nyilvános béta: szimulált fizetés – nincs vásárlási kötelezettség.'
        : 'Tulajdonosi teszt: szimulált fizetés – nem valódi Stripe tranzakció.',
    })
  }

  const { createAuctionCheckoutSession } = await import('@/lib/stripe-connect-auction')
  const checkout = await createAuctionCheckoutSession({
    orderId: order.id,
    amountHuf: totalHuf,
    applicationFeeHuf: order.sellerFeeHuf + order.buyerFeeHuf,
    listingTitle: order.listing.title,
    buyerEmail: session.email,
  })

  if ('error' in checkout && simulateAllowed) {
    await prisma.auctionOrder.update({
      where: { id: order.id },
      data: { status: 'paid', paymentProvider: 'simulated' },
    })
    return NextResponse.json({
      ok: true,
      orderId: order.id,
      simulated: true,
      finalPriceHuf: order.finalPriceHuf,
      sellerFeeHuf: order.sellerFeeHuf,
      buyerFeeHuf: order.buyerFeeHuf,
      paymentProvider: 'simulated',
      message: 'Szimulált fizetés – nem valódi Stripe tranzakció.',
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