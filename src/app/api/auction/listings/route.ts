import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { createAuctionListing, getAuctionListingsPublic } from '@/lib/auction-service'
import { normalizeAuctionListingCreatePricing } from '@/lib/auction-listing-sale-mode'
import { parseAuctionShippingOptions } from '@/lib/shipping/auction-shipping-options'
import { validateMarketplaceShippingOffers } from '@/lib/shipping/marketplace-shipping-catalog'
import { getFreeShippingRulesFromDb } from '@/lib/shipping/free-shipping-settings-db'
import { mergeFreeShippingRules } from '@/lib/shipping/free-shipping-settings'
import { blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'
import { auctionExperienceOpenForRequest } from '@/lib/auction-access'
import { scheduleAuctionListingTranslations } from '@/lib/auction-listing-translate'
import { getIdempotencyKey, getIdempotentResponse, setIdempotentResponse } from '@/lib/idempotency'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const status = url.searchParams.get('status') ?? 'active'
  if (!(await auctionExperienceOpenForRequest(request))) {
    return NextResponse.json({ listings: [] })
  }
  const listings = await getAuctionListingsPublic({ status })
  return NextResponse.json({ listings })
}

export async function POST(request: Request) {
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const data = body as Record<string, unknown>
  const title = String(data.title ?? '').trim()
  const description = String(data.description ?? '').trim()
  if (!title) {
    return NextResponse.json(
      { error: 'listing_title_required', wizardStep: 1, field: 'title' },
      { status: 400 }
    )
  }
  if (!description) {
    return NextResponse.json(
      { error: 'listing_description_required', wizardStep: 1, field: 'description' },
      { status: 400 }
    )
  }

  const pricing = normalizeAuctionListingCreatePricing({
    saleMode: data.saleMode,
    startPriceHuf: data.startPriceHuf,
    fixedPriceHuf: data.fixedPriceHuf,
    durationDays: data.durationDays,
    bidIncrementHuf: data.bidIncrementHuf,
    reservePriceHuf: data.reservePriceHuf,
    buyNowPriceHuf: data.buyNowPriceHuf,
  })
  if (!pricing.ok) {
    return NextResponse.json({ error: pricing.error }, { status: 400 })
  }

  const parsedShipping = parseAuctionShippingOptions(data.shippingOptions)
  const offered = parsedShipping.offeredDeliveryMethods
  if (!offered?.length) {
    return NextResponse.json({ error: 'shipping_methods_required', wizardStep: 3 }, { status: 400 })
  }
  const shippingRules = mergeFreeShippingRules(await getFreeShippingRulesFromDb())
  const shippingCheck = validateMarketplaceShippingOffers(offered, shippingRules)
  if (!shippingCheck.ok) {
    return NextResponse.json(
      { error: shippingCheck.error, wizardStep: 3 },
      { status: 400 }
    )
  }

  const idempotencyKey = getIdempotencyKey(request)
  const idemStoreKey = idempotencyKey ? `auction-listing-create:${userId}:${idempotencyKey}` : null
  if (idemStoreKey) {
    const cached = await getIdempotentResponse(idemStoreKey)
    if (cached) {
      return NextResponse.json(cached.body, { status: cached.status, headers: cached.headers })
    }
  }

  const displayName = session?.email?.split('@')[0] ?? 'Eladó'
  let listing
  try {
    listing = await createAuctionListing({
    userId,
    displayName,
    title,
    description,
    saleMode: pricing.saleMode,
    startPriceHuf: pricing.startPriceHuf,
    durationDays: pricing.durationDays,
    bidIncrementHuf: pricing.bidIncrementHuf,
    reservePriceHuf: pricing.reservePriceHuf,
    buyNowPriceHuf: pricing.buyNowPriceHuf,
    shopProductId: data.shopProductId != null ? String(data.shopProductId) : undefined,
    shopSku: data.shopSku != null ? String(data.shopSku) : undefined,
    brand: data.brand != null ? String(data.brand) : undefined,
    productModel: data.productModel != null ? String(data.productModel) : undefined,
    size: data.size != null ? String(data.size) : undefined,
    color: data.color != null ? String(data.color) : undefined,
    colors: Array.isArray(data.colors) ? (data.colors as string[]) : undefined,
    material: data.material != null ? String(data.material) : undefined,
    materials: Array.isArray(data.materials) ? (data.materials as string[]) : undefined,
    conditionLabel: data.conditionLabel != null ? String(data.conditionLabel) : undefined,
    category: data.category != null ? String(data.category) : undefined,
    subcategory: data.subcategory != null ? String(data.subcategory) : undefined,
    categoryNodeId: data.categoryNodeId != null ? String(data.categoryNodeId) : undefined,
    defects: data.defects != null ? String(data.defects) : undefined,
    coverImage: data.coverImage != null ? String(data.coverImage) : undefined,
    images: Array.isArray(data.images) ? (data.images as string[]) : undefined,
    shippingOptions: data.shippingOptions,
    listingKind: 'user',
    })
  } catch (err) {
    const code = err instanceof Error ? err.message : ''
    if (code === 'shop_product_not_found' || code === 'shop_sku_mismatch') {
      return NextResponse.json({ error: code }, { status: 400 })
    }
    throw err
  }
  const aiLearning = data.aiLearning as Record<string, unknown> | undefined
  if (aiLearning?.suggestion && aiLearning?.final) {
    try {
      const suggestion = aiLearning.suggestion as import('@/lib/auction-listing-vision').ListingVisionSuggestion
      const finalFields = aiLearning.final as import('@/lib/gulumen-ai/learning-capture').FinalListingAiFields
      const fp = typeof aiLearning.imageFingerprint === 'string' ? aiLearning.imageFingerprint : undefined
      const { captureAuctionListingAiCorrections } = await import('@/lib/gulumen-ai/learning-capture')
      void captureAuctionListingAiCorrections({
        userId,
        imageFingerprint: fp,
        aiSuggestion: suggestion,
        finalFields,
        imageUrls: Array.isArray(aiLearning.imageUrls) ? (aiLearning.imageUrls as string[]) : undefined,
        productDataReviewConfirmed: aiLearning.productDataReviewConfirmed === true,
      }).catch(() => null)
    } catch {
      // tanulási napló hiba ne akadályozza a közzétételt
    }
  }

  scheduleAuctionListingTranslations(listing.id)
  const responseBody = { listing, translations: { status: 'scheduled' as const } }
  if (idemStoreKey) {
    await setIdempotentResponse(idemStoreKey, responseBody, 201)
  }
  return NextResponse.json(responseBody, { status: 201 })
}