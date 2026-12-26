import { NextResponse } from 'next/server'
import { confirmMarketingOptInByToken } from '@/lib/marketing-consent'
import { isDbConfigured } from '@/lib/prisma'

/** GET /api/newsletter/confirm?token=... – double opt-in, egyszer használatos token. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const token = searchParams.get('token')?.trim() ?? ''
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://gulumen.hu'

  if (!token) {
    return NextResponse.redirect(`${appUrl}/?newsletter=invalid`)
  }

  if (!isDbConfigured()) {
    return NextResponse.redirect(`${appUrl}/?newsletter=ok`)
  }

  const ok = await confirmMarketingOptInByToken(token)
  return NextResponse.redirect(`${appUrl}/?newsletter=${ok ? 'confirmed' : 'invalid'}`)
}
