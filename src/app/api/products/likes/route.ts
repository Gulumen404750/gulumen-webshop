import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { isDbConfigured } from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'
import { parseProductLikeIds } from '@/lib/product-like-ids'
import * as ProductLikes from '@/lib/product-likes'
import { getLikeGamificationStatus } from '@/lib/gamification/like-gamification'

const MAX_QUERY_LENGTH = 4_000

/**
 * GET /api/products/likes?ids=a,b,c
 * Egy listanézet összes like-száma egy kérésben (a kártyánkénti GET helyett).
 * A limit külön vödör: nem osztozik a 60/perc alapértelmezett API-kereten.
 */
export async function GET(request: Request) {
  const limit = await rateLimit(request, { maxPerWindow: 120, windowMs: 60_000 })
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Túl sok kérés. Próbáld újra később.' },
      { status: 429 }
    )
  }

  try {
    const raw = new URL(request.url).searchParams.get('ids')
    if (raw && raw.length > MAX_QUERY_LENGTH) {
      return NextResponse.json({ error: 'Too many ids' }, { status: 400 })
    }
    const ids = parseProductLikeIds(raw)
    const counts = await ProductLikes.getLikesCounts(ids)

    let likedIds: string[] = []
    let pointLimitReached = false
    try {
      const session = await getSession(request)
      if (session) {
        const userId = await resolveSessionUserId(session)
        if (userId) {
          likedIds = await ProductLikes.getLikedIdsAmong(ids, userId, session.email)
          if (isDbConfigured()) {
            const status = await getLikeGamificationStatus(userId)
            pointLimitReached = status?.pointLimitReached === true
          } else {
            const { devGetLikeStatus } = await import('@/lib/dev-gamification')
            pointLimitReached = devGetLikeStatus(userId).pointLimitReached === true
          }
        }
      }
    } catch {
      likedIds = []
      pointLimitReached = false
    }

    const res = NextResponse.json({ counts, likedIds, pointLimitReached })
    res.headers.set('Cache-Control', 'private, no-store')
    return res
  } catch {
    return NextResponse.json({ counts: {}, likedIds: [], pointLimitReached: false })
  }
}
