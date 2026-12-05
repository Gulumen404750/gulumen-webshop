import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { analyzeListingFromImages, logAuctionVisionUsage } from '@/lib/auction-listing-vision'
import { fingerprintImageUrls } from '@/lib/auction-vision-fingerprint'
import { normalizeImageUrl, isValidImageUrl } from '@/lib/product-images'
import { readEnv } from '@/lib/bootstrap-auth-env'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: { imageUrls?: unknown; sellerHint?: unknown; fingerprint?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const raw = Array.isArray(body.imageUrls) ? body.imageUrls : []
  const imageUrls = raw
    .filter((u): u is string => typeof u === 'string')
    .map((u) => normalizeImageUrl(u))
    .filter(isValidImageUrl)
    .slice(0, 5)

  if (imageUrls.length === 0) {
    return NextResponse.json({ error: 'missing_image_urls' }, { status: 400 })
  }

  const fingerprint = fingerprintImageUrls(imageUrls)

  const openai = readEnv('OPENAI_API_KEY')
  const visionUrl = readEnv('AUCTION_VISION_API_URL')
  if (!openai && !visionUrl) {
    return NextResponse.json(
      {
        ok: false,
        error: 'vision_not_configured',
        message: 'Nincs vision API kulcs. Töltsd ki manuálisan a mezőket.',
      },
      { status: 503 }
    )
  }

  const sellerHint = typeof body.sellerHint === 'string' ? body.sellerHint : undefined
  const suggestion = await analyzeListingFromImages(imageUrls, { sellerHint })
  if (!suggestion) {
    return NextResponse.json({ ok: false, error: 'vision_unavailable' }, { status: 503 })
  }

  await logAuctionVisionUsage({
    userId,
    imageCount: imageUrls.length,
    provider: suggestion.provider,
    imageFingerprint: fingerprint,
  })

  return NextResponse.json({ ok: true, fingerprint, suggestion })
}