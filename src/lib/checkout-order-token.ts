import { createHmac, timingSafeEqual } from 'crypto'
import { resolveNextAuthSecret } from '@/lib/bootstrap-auth-env'

const TTL_MS = 2 * 60 * 60 * 1000

function secret(): string {
  return (
    process.env.JWT_SECRET?.trim() ||
    resolveNextAuthSecret() ||
    process.env.SESSION_SECRET?.trim() ||
    ''
  )
}

export function signCheckoutOrderToken(orderId: string, now = Date.now()): string | null {
  const key = secret()
  if (!key) return null
  const exp = now + TTL_MS
  const payload = `${orderId}.${exp}`
  const sig = createHmac('sha256', key).update(payload).digest('hex')
  return `${payload}.${sig}`
}

export function verifyCheckoutOrderToken(token: string, orderId: string, now = Date.now()): boolean {
  const key = secret()
  if (!key || !token) return false
  const parts = token.split('.')
  if (parts.length !== 3) return false
  const [id, expRaw, sig] = parts
  if (id !== orderId) return false
  const exp = Number(expRaw)
  if (!Number.isFinite(exp) || exp < now) return false
  const payload = `${id}.${expRaw}`
  const expected = createHmac('sha256', key).update(payload).digest('hex')
  try {
    return timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expected, 'hex'))
  } catch {
    return false
  }
}
