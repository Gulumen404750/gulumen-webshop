import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { analyzeListingFromImages, logAuctionVisionUsage } from '@/lib/auction-listing-vision'
import { fingerprintImageUrls } from '@/lib/auction-vision-fingerprint'
import { normalizeImageUrl } from '@/lib/product-images'
import { filterVisionInputImageRefs, toVisionAccessibleImageUrls } from '@/lib/vision-image-urls'
import { resolveVisionImagesForOpenAi } from '@/lib/vision-image-resolve'
import { isGulumenAiConfigured, getGulumenAiConfigFromEnv } from '@/lib/gulumen-ai'
import { checkGulumenAiDailyLimit } from '@/lib/gulumen-ai/limits'
import { getCachedListingVision, setCachedListingVision } from '@/lib/gulumen-ai/vision-cache'
import { rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const visionLimit = await rateLimit(request, { maxPerWindow: 8, windowMs: 60_000 })
  if (!visionLimit.ok) return NextResponse.json({ error: 'rate_limited' }, { status: 429 })

  let body: { imageUrls?: unknown; sellerHint?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const raw = Array.isArray(body.imageUrls) ? body.imageUrls : []
  const inputRefs = filterVisionInputImageRefs(
    raw.filter((u): u is string => typeof u === 'string').map((u) => normalizeImageUrl(u))
  ).slice(0, 5)

  if (inputRefs.length === 0) {
    return NextResponse.json(
      {
        error: 'missing_image_urls',
        message: 'A képeknek előbb szerverre kell kerülniük (feltöltés befejezése).',
      },
      { status: 400 }
    )
  }

  const imageUrls = await resolveVisionImagesForOpenAi(inputRefs)
  if (imageUrls.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: 'vision_unavailable',
        message: 'A feltöltött képek nem olvashatók a szerveren. Próbáld újra a feltöltést.',
      },
      { status: 503 }
    )
  }

  if (!isGulumenAiConfigured(getGulumenAiConfigFromEnv())) {
    return NextResponse.json(
      {
        ok: false,
        error: 'gulumen_ai_not_configured',
        message:
          'A GULUMEN AI nincs konfigurálva (OPENAI_API_KEY – ugyanaz, mint a webshop asszisztens). Töltsd ki manuálisan a mezőket.',
      },
      { status: 503 }
    )
  }

  const limit = await checkGulumenAiDailyLimit('auction_listing_vision', userId)
  if (!limit.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: 'daily_limit',
        limit: limit.limit,
        message: `Elérted a napi ${limit.limit} AI felismerés limitet. Holnap újra próbálhatod, vagy töltsd ki kézzel.`,
      },
      { status: 429 }
    )
  }

  const fingerprint = fingerprintImageUrls(toVisionAccessibleImageUrls(inputRefs))
  const cached = await getCachedListingVision(fingerprint)
  if (cached) {
    return NextResponse.json({ ok: true, fingerprint, suggestion: cached, fromCache: true })
  }

  const sellerHint = typeof body.sellerHint === 'string' ? body.sellerHint : undefined
  const analyzed = await analyzeListingFromImages(inputRefs, { sellerHint, userId })
  if (!analyzed.ok) {
    const error =
      analyzed.code === 'no_readable_images' ? 'vision_unavailable' : analyzed.code === 'openai_failed' ? 'vision_unavailable' : 'vision_unavailable'
    return NextResponse.json(
      {
        ok: false,
        error,
        code: analyzed.code,
        detail: analyzed.detail,
        message:
          analyzed.code === 'no_readable_images'
            ? 'A feltöltött képek nem olvashatók. Próbáld újra a feltöltést.'
            : undefined,
      },
      { status: 503 }
    )
  }
  const suggestion = analyzed.suggestion

  await setCachedListingVision(fingerprint, suggestion, suggestion.provider)
  await logAuctionVisionUsage({
    userId,
    imageCount: imageUrls.length,
    provider: suggestion.provider,
    imageFingerprint: fingerprint,
  })

  return NextResponse.json({ ok: true, fingerprint, suggestion })
}