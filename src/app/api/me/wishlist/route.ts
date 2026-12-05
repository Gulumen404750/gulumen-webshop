import { NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { resolveShopWishlistForUser } from '@/lib/wishlist-resolve'

/**
 * GET /api/me/wishlist – user kedvencei (privát), session alapján.
 * Visszaadja a productIds-t és a teljes termékobjektumokat (katalógus-szűrés nélkül).
 */
export async function GET(request: Request) {
  const limit = await rateLimit(request)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Túl sok kérés. Próbáld újra később.' },
      { status: 429 }
    )
  }
  try {
    const session = await getSession(request)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const userId = await resolveSessionUserId(session)
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const payload = await resolveShopWishlistForUser(userId, session.email)

    return NextResponse.json({
      productIds: payload.productIds,
      products: payload.products,
      items: payload.items,
      availableCount: payload.availableCount,
      dismissedIds: payload.dismissedIds,
    })
  } catch (e) {
    console.error('[api/me/wishlist] GET', e)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
