import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { rateLimit } from '@/lib/rate-limit'
import { isDbConfigured } from '@/lib/prisma'
import { lookupRedeemableCode } from '@/lib/redeem-code'
import { previewGiftPointCode } from '@/lib/gamification/gift-point-codes'
import { GIFT_POINT_VALIDITY_DAYS } from '@/lib/gamification/constants'

const NO_STORE = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
}

/**
 * GET /api/codes/preview?code=
 * Kupon / ajándékpont előnézet bejelentkezés nélkül is – nem vált be.
 */
export async function GET(request: Request) {
  const limit = await rateLimit(request)
  if (!limit.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: NO_STORE })
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database unavailable.' }, { status: 503, headers: NO_STORE })
  }

  const url = new URL(request.url)
  const raw = (url.searchParams.get('code') ?? url.searchParams.get('token') ?? '').trim()
  if (!raw) {
    return NextResponse.json({ error: 'Missing code.', code: 'code_required' }, { status: 400, headers: NO_STORE })
  }

  const session = await getSession(request)
  const userId = session ? await resolveSessionUserId(session) : null

  const looked = await lookupRedeemableCode(raw, userId)

  if (looked.kind === 'coupon') {
    const c = looked.coupon
    return NextResponse.json(
      {
        kind: 'coupon',
        code: c.code,
        discountType: c.discountType === 'fixed' ? 'fixed' : 'percent',
        discountValue: c.discountValue,
        minOrderHuf: c.minOrderHuf,
        validUntil: c.validUntil ? c.validUntil.toISOString() : null,
        source: c.source,
        requiresLogin: Boolean(c.userId),
      },
      { headers: NO_STORE }
    )
  }

  if (looked.kind === 'coupon_error') {
    return NextResponse.json(
      {
        kind: 'coupon_error',
        code: looked.code,
        error: looked.error,
        requiresLogin: looked.code === 'coupon_login_required',
      },
      { headers: NO_STORE }
    )
  }

  if (looked.kind === 'gift_points') {
    const preview = await previewGiftPointCode(looked.token)
    return NextResponse.json(
      {
        kind: 'gift_points',
        status: preview.status,
        points: preview.status === 'not_found' ? null : preview.points,
        validityDays: GIFT_POINT_VALIDITY_DAYS,
        token: looked.token,
      },
      { headers: NO_STORE }
    )
  }

  return NextResponse.json({ kind: 'none' }, { headers: NO_STORE })
}