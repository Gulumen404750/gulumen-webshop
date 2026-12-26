import { getSession, resolveSessionUserId } from '@/lib/auth'
import type { Order } from '@/lib/orders'

export async function authorizeCheckoutOrderAccess(
  request: Request,
  order: Pick<Order, 'id' | 'userId' | 'customerEmail'>
): Promise<boolean> {
  const session = await getSession(request)
  if (session) {
    const userId = await resolveSessionUserId(session)
    if (userId && order.userId && userId === order.userId) return true
    if (session.email && order.customerEmail) {
      if (session.email.trim().toLowerCase() === order.customerEmail.trim().toLowerCase()) {
        return true
      }
    }
  }

  const url = new URL(request.url)
  const headerToken = request.headers.get('x-checkout-order-token')?.trim()
  const queryToken = url.searchParams.get('token')?.trim()
  const token = headerToken || queryToken
  if (!token) return false
  const { verifyCheckoutOrderToken } = await import('@/lib/checkout-order-token')
  return verifyCheckoutOrderToken(token, order.id)
}
