import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { canConfirmAuctionReceipt } from '@/lib/auction-rating-eligibility'
import { prisma, isDbConfigured } from '@/lib/prisma'

export async function POST(
  request: Request,
  { params }: { params: { orderId: string } }
) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const order = await prisma.auctionOrder.findFirst({
    where: { id: params.orderId, buyerUserId: userId },
  })
  if (!order) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  if (!canConfirmAuctionReceipt(order, userId)) {
    return NextResponse.json({ error: 'receipt_not_allowed' }, { status: 409 })
  }

  const updated = await prisma.auctionOrder.update({
    where: { id: order.id },
    data: { buyerConfirmedReceiptAt: new Date() },
  })
  return NextResponse.json({
    ok: true,
    buyerConfirmedReceiptAt: updated.buyerConfirmedReceiptAt,
  })
}