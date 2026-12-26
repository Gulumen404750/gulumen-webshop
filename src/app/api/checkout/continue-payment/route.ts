import { NextResponse } from 'next/server'
import { getOrderByStripeSessionId, getOrdersByGroupId } from '@/lib/orders'
import { prisma, isDbConfigured } from '@/lib/prisma'

/** Vegyes kosár: az első Stripe fizetés után a következő pending session URL-je. */
export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get('session_id')?.trim() ?? ''
  if (!sessionId) {
    return NextResponse.json({ error: 'missing_session' }, { status: 400 })
  }

  const paidOrder = await getOrderByStripeSessionId(sessionId)
  if (!paidOrder?.orderGroupId) {
    return NextResponse.json({ nextUrl: null })
  }

  const group = await getOrdersByGroupId(paidOrder.orderGroupId)
  const pending = group.find((o) => o.status === 'payment_pending' && o.id !== paidOrder.id)
  if (!pending) return NextResponse.json({ nextUrl: null })

  if (isDbConfigured()) {
    const tx = await prisma.paymentTransaction.findFirst({
      where: { orderId: pending.id, status: { in: ['created', 'pending'] } },
      orderBy: { createdAt: 'desc' },
    })
    if (tx?.checkoutUrl) {
      return NextResponse.json({ nextUrl: tx.checkoutUrl, orderId: pending.id })
    }
  }

  return NextResponse.json({ nextUrl: null, orderId: pending.id, pending: true })
}
