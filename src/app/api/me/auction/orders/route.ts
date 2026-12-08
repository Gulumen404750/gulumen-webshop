import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { getMyAuctionOrders } from '@/lib/auction-service'
import { isSimulatedAuctionDeliveryAllowed } from '@/lib/auction-receipt-service'

export async function GET(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const orders = await getMyAuctionOrders(userId)
  return NextResponse.json({
    orders,
    simulatedDelivery: isSimulatedAuctionDeliveryAllowed(),
  })
}