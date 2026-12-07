import { normalizeEmail } from '@/lib/user-email'

const TEST_MAIL_RE = /^e2e-[a-z0-9-]+@test\.local$/i

export function isRegisteredVerifiedEmailUser(user: {
  email: string
  emailVerifiedAt: Date | null
}): boolean {
  const email = normalizeEmail(user.email)
  if (!email || !email.includes('@')) return false
  return user.emailVerifiedAt != null
}

/** Élesben minden jogosult cím; tesztben csak @test.local (env). */
export function maySendAuctionTransactionalEmail(to: string): boolean {
  const email = normalizeEmail(to)
  if (!email) return false
  if (process.env.AUCTION_EMAIL_TEST_ONLY === '1') {
    return TEST_MAIL_RE.test(email)
  }
  return true
}