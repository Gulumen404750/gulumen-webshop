import { createHash, randomBytes } from 'crypto'
import { secureCompare } from '@/lib/secure-compare'

/** Új callback token (plain) és SHA-256 hash tárolásra. */
export function generateCallbackToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('hex')
  return { token, tokenHash: hashCallbackToken(token) }
}

export function hashCallbackToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

/** Timing-safe összehasonlítás a webhook `token` mezőjére (hash-elt tárolás). */
export function verifyCallbackToken(providedToken: string | null | undefined, storedHash: string): boolean {
  if (typeof providedToken !== 'string' || providedToken.length === 0) return false
  const providedHash = hashCallbackToken(providedToken)
  return secureCompare(providedHash, storedHash)
}