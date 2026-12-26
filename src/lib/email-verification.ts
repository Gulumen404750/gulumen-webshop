import { createHash, randomBytes } from 'crypto'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isResendConfigured, sendMailRequired } from '@/lib/mail'
import { resolvePublicAppUrl } from '@/lib/bootstrap-auth-env'

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000

export function hashEmailVerificationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export function newEmailVerificationToken(): { token: string; hash: string; expiresAt: Date } {
  const token = randomBytes(32).toString('hex')
  return {
    token,
    hash: hashEmailVerificationToken(token),
    expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
  }
}

export async function issueEmailVerification(userId: string, email: string): Promise<boolean> {
  if (!isDbConfigured()) return false
  const issued = newEmailVerificationToken()
  await prisma.user.update({
    where: { id: userId },
    data: {
      emailVerificationTokenHash: issued.hash,
      emailVerificationExpiresAt: issued.expiresAt,
    },
  })
  const appUrl = resolvePublicAppUrl().replace(/\/$/, '')
  const verifyUrl = `${appUrl}/api/auth/verify-email?token=${encodeURIComponent(issued.token)}`
  if (!isResendConfigured()) {
    if (process.env.NODE_ENV !== 'production') {
      console.info('[email-verification] mail skipped (no Resend)', { userId })
    }
    return process.env.NODE_ENV !== 'production'
  }
  const result = await sendMailRequired({
    to: email,
    subject: 'Gulumen – Erősítsd meg az e-mail címed',
    html: `<p>Erősítsd meg a Gulumen fiókod e-mail címét:</p><p><a href="${verifyUrl}">E-mail cím megerősítése</a></p><p>A link 24 óráig érvényes.</p>`,
  })
  return result.ok
}

export async function consumeEmailVerificationToken(token: string): Promise<{ ok: boolean; email?: string }> {
  if (!isDbConfigured() || !token.trim()) return { ok: false }
  const hash = hashEmailVerificationToken(token.trim())
  const user = await prisma.user.findUnique({ where: { emailVerificationTokenHash: hash } })
  if (!user) return { ok: false }
  if (!user.emailVerificationExpiresAt || user.emailVerificationExpiresAt.getTime() < Date.now()) {
    return { ok: false }
  }
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerifiedAt: new Date(),
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
    },
  })
  return { ok: true, email: user.email }
}
