import { NextResponse } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'
import { confirmCustomerPasswordReset } from '@/lib/customer-password-reset'

export async function POST(request: Request) {
  const limit = await rateLimit(request, { preset: 'auth' })
  if (!limit.ok) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 })
  }
  const body = (await request.json().catch(() => ({}))) as { token?: unknown; password?: unknown }
  const token = typeof body.token === 'string' ? body.token : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!token || !password) {
    return NextResponse.json({ error: 'Hiányzó token vagy jelszó.' }, { status: 400 })
  }
  const result = await confirmCustomerPasswordReset(token, password)
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 })
  }
  return NextResponse.json({ ok: true })
}
