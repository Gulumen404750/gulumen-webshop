import { NextResponse } from 'next/server'
import { getOrderById } from '@/lib/orders'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { toPublicOrderView } from '@/lib/order-public'

/**
 * GET /api/orders/public?id=
 * Sikeroldal crypto / `?order=` ág. Nyilvános összefoglaló; PII csak a tulajdonosnak.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const orderId = searchParams.get('id')?.trim()
  if (!orderId) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 })
  }
  const order = await getOrderById(orderId)
  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }

  const session = await getSession(request)
  const sessionUserId = session ? await resolveSessionUserId(session) : null
  const isOwner = Boolean(sessionUserId && order.userId && order.userId === sessionUserId)
  return NextResponse.json(toPublicOrderView(order, { isOwner }))
}
