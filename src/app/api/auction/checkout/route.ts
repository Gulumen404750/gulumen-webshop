import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { prisma, isDbConfigured } from '@/lib/prisma'

/**
 * Aukciós megnyert tétel fizetése – külön a shop POST /api/checkout-tól.
 * Éles Stripe/Connect integráció csak tulajdonosi jóváhagyással.
 */
export async function POST(request: Request) {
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
  })
  if (!order) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  return NextResponse.json({
    ok: true,
    message: 'auction_checkout_stub',
    orderId: order.id,
    finalPriceHuf: order.finalPriceHuf,
    sellerFeeHuf: order.sellerFeeHuf,
    buyerFeeHuf: order.buyerFeeHuf,
    paymentProvider: 'stripe_connect_pending',
  })
}