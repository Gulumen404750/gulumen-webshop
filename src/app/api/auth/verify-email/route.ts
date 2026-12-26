import { NextResponse } from 'next/server'
import { consumeEmailVerificationToken } from '@/lib/email-verification'
import { resolvePublicAppUrl } from '@/lib/bootstrap-auth-env'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { setMarketingOptIn } from '@/lib/marketing-consent'

export async function GET(request: Request) {
  const appUrl = resolvePublicAppUrl().replace(/\/$/, '')
  const token = new URL(request.url).searchParams.get('token')?.trim() ?? ''
  const result = await consumeEmailVerificationToken(token)
  if (!result.ok || !result.email) {
    return NextResponse.redirect(`${appUrl}/profil?email=invalid`)
  }

  if (isDbConfigured()) {
    const user = await prisma.user.findUnique({
      where: { email: result.email },
      select: { marketingOptInSource: true },
    })
    if (user?.marketingOptInSource === 'registration') {
      await setMarketingOptIn({
        email: result.email,
        optedIn: true,
        source: 'registration',
        confirmed: true,
      })
    }
  }

  return NextResponse.redirect(`${appUrl}/profil?email=verified`)
}
