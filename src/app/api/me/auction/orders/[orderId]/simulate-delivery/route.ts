import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import {
  isSimulatedAuctionDeliveryAllowed,
  recordVerifiedAuctionDelivery,
} from '@/lib/auction-receipt-service'
import { prisma, isDbConfigured } from '@/lib/prisma'

/** Próba: igazolt kézbesítés futár API nélkül. Éles fizetés mellett tiltva. Nem átvételi jóváhagyás. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  if (!isSimulatedAuctionDeliveryAllowed()) {
    return NextResponse.json({ error: 'live_delivery_requires_courier' }, { status: 403 })
  }
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const { orderId } = await params
  const owned = await prisma.auctionOrder.findFirst({
    where: { id: orderId, buyerUserId: userId },
    select: { id: true },
  })
  if (!owned) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const result = await recordVerifiedAuctionDelivery(orderId)
  if (!result.ok) return NextResponse.json({ error: result.code }, { status: 409 })
  return NextResponse.json(result)
}
