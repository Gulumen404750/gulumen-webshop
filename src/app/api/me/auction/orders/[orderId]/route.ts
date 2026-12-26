import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { getAuctionOrderPageForBuyer } from '@/lib/auction-receipt-service'

/** Csak a rendelés vevője látja. Más vásárló ugyanazt a 404-et kapja, mint egy hiányzó rendelés. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { orderId } = await params
  const result = await getAuctionOrderPageForBuyer(orderId, userId)
  if (!result.ok) {
    const status = result.code === 'db_not_configured' ? 503 : 404
    return NextResponse.json({ error: result.code }, { status })
  }
  return NextResponse.json(result)
}
