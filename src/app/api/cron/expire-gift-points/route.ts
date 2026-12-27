import { NextResponse } from 'next/server'
import { isDbConfigured } from '@/lib/prisma'
import { assertCronAuthorized } from '@/lib/cron-auth'
import { expireDueGiftPoints } from '@/lib/gamification/gift-points'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/**
 * GET /api/cron/expire-gift-points
 * Napi: lejárt ajándékpont-maradék levonása, idempotens grantonként.
 * Auth: Authorization: Bearer <CRON_SECRET>
 */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied

  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  try {
    const result = await expireDueGiftPoints()
    return NextResponse.json({ ok: true, ...result })
  } catch (e) {
    console.error('[cron/expire-gift-points]', e)
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    )
  }
}
