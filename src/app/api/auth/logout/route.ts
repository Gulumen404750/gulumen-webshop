import { NextResponse } from 'next/server'
import { bumpUserSessionVersion, getClearSessionCookieHeader, getSession, resolveSessionUserId } from '@/lib/auth'
import { rateLimit } from '@/lib/rate-limit'

export async function POST(request: Request) {
  const limit = await rateLimit(request, { preset: 'auth' })
  if (!limit.ok) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }

  const session = await getSession(request)
  if (session) {
    const userId = await resolveSessionUserId(session)
    if (userId) {
      try {
        await bumpUserSessionVersion(userId)
      } catch (err) {
        console.error('[auth/logout] sessionVersion bump failed', err)
      }
    }
  }

  const response = NextResponse.json({ ok: true })
  response.headers.set('Set-Cookie', getClearSessionCookieHeader())
  return response
}
