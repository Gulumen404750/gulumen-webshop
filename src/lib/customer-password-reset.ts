import { createHash, randomBytes } from 'crypto'
import bcrypt from 'bcryptjs'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isResendConfigured, sendMailRequired } from '@/lib/mail'
import { resolvePublicAppUrl } from '@/lib/bootstrap-auth-env'
import { bumpUserSessionVersion } from '@/lib/auth'
import { maskEmail } from '@/lib/admin-pii'

const TOKEN_TTL_MS = 60 * 60 * 1000

export function hashCustomerPasswordResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function issueCustomerPasswordReset(email: string): Promise<void> {
  if (!isDbConfigured()) return
  const emailNorm = email.trim().toLowerCase()
  const user = await prisma.user.findUnique({
    where: { email: emailNorm },
    select: { id: true, passwordHash: true, email: true },
  })
  // Always succeed from the caller's view (no account enumeration).
  if (!user?.passwordHash) return

  const token = randomBytes(32).toString('hex')
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetTokenHash: hashCustomerPasswordResetToken(token),
      passwordResetExpiresAt: new Date(Date.now() + TOKEN_TTL_MS),
    },
  })

  const appUrl = resolvePublicAppUrl().replace(/\/$/, '')
  const resetUrl = `${appUrl}/jelszo-visszaallitas?token=${encodeURIComponent(token)}`
  if (!isResendConfigured()) {
    if (process.env.NODE_ENV !== 'production') {
      console.info('[password-reset] mail skipped (no Resend)', { emailHint: maskEmail(user.email) })
    }
    return
  }
  await sendMailRequired({
    to: user.email,
    subject: 'Gulumen – jelszó visszaállítása',
    html: `<p>Jelszó-visszaállítást kértél. A link 1 óráig érvényes:</p><p><a href="${resetUrl}">Új jelszó megadása</a></p><p>Ha nem te kérted, hagyd figyelmen kívül ezt a levelet.</p>`,
  })
}

export async function confirmCustomerPasswordReset(
  token: string,
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isDbConfigured()) return { ok: false, error: 'Database not configured' }
  if (newPassword.length < 8) return { ok: false, error: 'A jelszó legalább 8 karakter legyen.' }
  const hash = hashCustomerPasswordResetToken(token.trim())
  const user = await prisma.user.findUnique({
    where: { passwordResetTokenHash: hash },
    select: { id: true, passwordResetExpiresAt: true },
  })
  if (!user || !user.passwordResetExpiresAt || user.passwordResetExpiresAt.getTime() < Date.now()) {
    return { ok: false, error: 'A visszaállító link érvénytelen vagy lejárt.' }
  }
  const passwordHash = await bcrypt.hash(newPassword, 10)
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      passwordResetTokenHash: null,
      passwordResetExpiresAt: null,
    },
  })
  await bumpUserSessionVersion(user.id)
  return { ok: true }
}
