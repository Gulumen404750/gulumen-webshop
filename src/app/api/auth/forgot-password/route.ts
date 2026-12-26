import { NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'
import { issueCustomerPasswordReset } from '@/lib/customer-password-reset'

export async function POST(request: Request) {
  const limit = await rateLimit(request, { preset: 'auth' })
  if (!limit.ok) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }
  const body = (await request.json().catch(() => ({}))) as { email?: unknown }
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Érvényes e-mail cím szükséges.' }, { status: 400 })
  }
  try {
    await issueCustomerPasswordReset(email)
  } catch (err) {
    console.error('[auth/forgot-password]', err)
  }
  return NextResponse.json({
    ok: true,
    message: 'Ha van ilyen fiók, elküldtük a visszaállító levelet.',
  })
}
