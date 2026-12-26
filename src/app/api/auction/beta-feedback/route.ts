import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isAuctionPublicBetaEnabled } from '@/lib/auction-beta'
import { blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'
import { rateLimit } from '@/lib/rate-limit'
import { isAllowedVisionHost } from '@/lib/vision-image-urls'

export async function POST(request: Request) {
  if (!isAuctionPublicBetaEnabled()) {
    return NextResponse.json({ error: 'beta_not_active' }, { status: 404 })
  }
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const limit = await rateLimit(request, { maxPerWindow: 8, windowMs: 60_000 })
  if (!limit.ok) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })

  const session = await getSession(request)
  const userId = session ? await resolveSessionUserId(session) : null
  const body = (await request.json().catch(() => null)) as {
    kind?: string
    message?: string
    screenshotUrl?: string
    email?: string
    pageUrl?: string
    locale?: string
  } | null

  const message = body?.message?.trim() ?? ''
  if (message.length < 8 || message.length > 8000) {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }

  const kind = ['bug', 'suggestion', 'feedback'].includes(body?.kind ?? '')
    ? body!.kind!
    : 'feedback'

  const screenshotUrl = sanitizeFeedbackScreenshotUrl(body?.screenshotUrl)

  const row = await prisma.auctionBetaFeedback.create({
    data: {
      userId,
      email: body?.email?.trim() || session?.email || null,
      kind,
      message,
      screenshotUrl,
      pageUrl: body?.pageUrl?.trim()?.slice(0, 500) || null,
      locale: body?.locale?.trim()?.slice(0, 8) || null,
    },
  })

  return NextResponse.json({ ok: true, id: row.id })
}

function sanitizeFeedbackScreenshotUrl(raw: string | undefined): string | null {
  const value = raw?.trim().slice(0, 2000) || ''
  if (!value) return null
  if (value.startsWith('/uploads/') || value.startsWith('/')) {
    if (value.startsWith('//')) return null
    return value
  }
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (!isAllowedVisionHost(url.hostname)) return null
    return url.toString()
  } catch {
    return null
  }
}