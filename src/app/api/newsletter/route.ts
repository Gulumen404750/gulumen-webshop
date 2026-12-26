import { NextResponse } from 'next/server'
import { rateLimit, rateLimitByEmail } from '@/lib/rate-limit'
import { maskEmail } from '@/lib/admin-pii'
import { setMarketingOptIn } from '@/lib/marketing-consent'
import { isDbConfigured } from '@/lib/prisma'
import { isResendConfigured, sendMailRequired } from '@/lib/mail'
import { buildNewsletterConfirmEmailHtml } from '@/lib/newsletter-email'

/**
 * Hírlevél feliratkozás – MarketingConsent (pending) + double opt-in e-mail.
 */

export async function POST(request: Request) {
  const limit = await rateLimit(request)
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Túl sok kérés. Próbáld újra később.' },
      { status: 429 }
    )
  }
  try {
    const body = await request.json()
    const email = typeof body?.email === 'string' ? body.email.trim() : ''
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Érvényes e-mail cím szükséges.' }, { status: 400 })
    }
    const emailLimit = rateLimitByEmail(email, 3, 60 * 60_000)
    if (!emailLimit.ok) {
      return NextResponse.json({ error: 'Túl sok kérés. Próbáld újra később.' }, { status: 429 })
    }

    if (isDbConfigured()) {
      await setMarketingOptIn({
        email,
        optedIn: true,
        source: 'newsletter',
        confirmed: false,
      })
    } else {
      console.info('[newsletter] signup (no DB):', maskEmail(email))
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://gulumen.hu').replace(/\/$/, '')
    const { issueMarketingConfirmToken } = await import('@/lib/marketing-consent')
    const confirmToken = isDbConfigured() ? await issueMarketingConfirmToken(email) : null
    const confirmUrl = confirmToken
      ? `${appUrl}/api/newsletter/confirm?token=${encodeURIComponent(confirmToken)}`
      : `${appUrl}/api/newsletter/confirm?token=invalid`

    if (!isResendConfigured()) {
      if (isDbConfigured() && process.env.NODE_ENV !== 'production' && confirmToken) {
        const { confirmMarketingOptInByToken } = await import('@/lib/marketing-consent')
        await confirmMarketingOptInByToken(confirmToken)
      }
      return NextResponse.json({
        ok: true,
        message:
          'Feliratkozás rögzítve. Ellenőrizd az e-mail fiókod a megerősítéshez (ha e-mail küldés be van állítva).',
      })
    }

    const result = await sendMailRequired({
      to: email,
      subject: 'Gulumen – Erősítsd meg a hírlevél feliratkozásod',
      html: buildNewsletterConfirmEmailHtml(confirmUrl, appUrl),
    })

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || 'A feliratkozás sikertelen.' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      ok: true,
      message: 'Ellenőrizd az e-mail fiókod a megerősítéshez.',
    })
  } catch {
    return NextResponse.json({ error: 'Szerver hiba.' }, { status: 500 })
  }
}
