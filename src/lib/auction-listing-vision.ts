import { suggestProductFromImageUrl } from '@/lib/auction-vision'
import { prisma, isDbConfigured } from '@/lib/prisma'
import {
  matchColorIdsFromText,
  matchMaterialsFromText,
  conditionById,
  AUCTION_CONDITIONS,
} from '@/lib/auction-listing-taxonomy'
import { ensureAuctionTaxonomySeeded } from '@/lib/auction-taxonomy-service'
import { resolveVisionImagesForOpenAi } from '@/lib/vision-image-resolve'
import { filterVisionInputImageRefs } from '@/lib/vision-image-urls'
import {
  getGulumenAiConfig,
  getGulumenAiConfigFromEnv,
  gulumenOpenAiVisionJson,
  isGulumenAiConfigured,
  logGulumenAiRequest,
  estimateOpenAiCostUsd,
  buildGulumenVisionPromptAppendix,
} from '@/lib/gulumen-ai'

export type ListingVisionSuggestion = {
  title?: string
  description?: string
  brand?: string
  productModel?: string
  size?: string
  colorIds?: string[]
  materials?: string[]
  categoryPathSlugs?: string[]
  categoryNodeId?: string
  gender?: 'women' | 'men' | 'kids' | 'unisex'
  conditionId?: string
  conditionLabel?: string
  defects?: string
  tagsVisible?: boolean
  barcode?: string
  skuOnLabel?: string
  retailPrice?: string
  uncertainFields?: string[]
  reviewFields?: string[]
  provider: string
}

const VISION_JSON_PROMPT = `You analyze PRODUCT LISTING photos for a second-hand marketplace (clothing, shoes, accessories, electronics, tools, furniture, etc.).
CRITICAL: Describe ONLY the item being sold. Ignore room decor, background furniture used as props, walls, floors, and unrelated objects.
Read care labels, brand tags, size tags, barcodes, and price tags ON THE PRODUCT when visible.
If a field cannot be verified from the images, OMIT it — never invent.
Mark fields you are unsure about in "reviewFields" (use keys: title, brand, size, colors, materials, category, condition, defects).
Do NOT output listing description text — only structured fields below.
Use Hungarian in title when writing listing copy.
categoryPathSlugs: array of taxonomy slugs from root to leaf, e.g. ["women_fashion","clothing","jackets_coats","bomber_jackets"].
conditionId one of: new_with_tags, new_without_tags, very_good, good, satisfactory, damaged — only if assessable.
gender: women | men | kids | unisex
colorIds: prefer ids: black, white, grey, beige, brown, red, blue, navy, green, etc.
materials: Hungarian names when possible (Pamut, PU műbőr, Poliészter, …) — only if tag or clear texture confirms.
Respond JSON only:
{
  "title": string?,
  "brand": string?,
  "productModel": string?,
  "size": string?,
  "colorIds": string[]?,
  "materials": string[]?,
  "categoryPathSlugs": string[]?,
  "gender": string?,
  "conditionId": string?,
  "defects": string?,
  "tagsVisible": boolean?,
  "barcode": string?,
  "skuOnLabel": string?,
  "retailPrice": string?,
  "reviewFields": string[]?
}`

async function resolveCategoryNodeId(pathSlugs: string[] | undefined): Promise<string | undefined> {
  if (!pathSlugs?.length || !isDbConfigured()) return undefined
  await ensureAuctionTaxonomySeeded()
  let parentId: string | null = null
  let lastId: string | undefined
  for (const slug of pathSlugs) {
    const node: { id: string } | null = await prisma.auctionCategoryNode.findFirst({
      where: { parentId, slug },
      select: { id: true },
    })
    if (!node) return lastId
    parentId = node.id
    lastId = node.id
  }
  return lastId
}

function normalizeCondition(id?: string, tagsVisible?: boolean): { conditionId?: string; conditionLabel?: string; review?: boolean } {
  if (!id) {
    if (tagsVisible) return { conditionId: 'new_with_tags', conditionLabel: AUCTION_CONDITIONS[0]!.labelHu, review: true }
    return {}
  }
  const c = conditionById(id)
  if (!c) return {}
  return { conditionId: id, conditionLabel: c.labelHu, review: tagsVisible === true && id !== 'new_with_tags' }
}

async function buildSuggestionFromJson(
  parsed: Record<string, unknown>,
  provider: string
): Promise<ListingVisionSuggestion> {
    const colorIds =
      Array.isArray(parsed.colorIds) && parsed.colorIds.length
        ? (parsed.colorIds as string[])
        : matchColorIdsFromText([
            String(parsed.title ?? ''),
            ...(Array.isArray(parsed.materials) ? (parsed.materials as string[]) : []),
          ])

    const materials =
      Array.isArray(parsed.materials) && parsed.materials.length
        ? (parsed.materials as string[])
        : matchMaterialsFromText([String(parsed.description ?? ''), String(parsed.title ?? '')])

    const categoryPathSlugs = Array.isArray(parsed.categoryPathSlugs)
      ? (parsed.categoryPathSlugs as string[])
      : undefined
    const categoryNodeId = await resolveCategoryNodeId(categoryPathSlugs)

    const cond = normalizeCondition(
      typeof parsed.conditionId === 'string' ? parsed.conditionId : undefined,
      parsed.tagsVisible === true
    )

    const reviewFields = Array.isArray(parsed.reviewFields) ? [...(parsed.reviewFields as string[])] : []
    if (cond.review && cond.conditionId) reviewFields.push('condition')

    return {
      title: typeof parsed.title === 'string' ? parsed.title : undefined,
      brand: typeof parsed.brand === 'string' ? parsed.brand : undefined,
      productModel: typeof parsed.productModel === 'string' ? parsed.productModel : undefined,
      size: typeof parsed.size === 'string' ? parsed.size : undefined,
      colorIds: colorIds.length ? colorIds : undefined,
      materials: materials.length ? materials : undefined,
      categoryPathSlugs,
      categoryNodeId,
      gender: ['women', 'men', 'kids', 'unisex'].includes(String(parsed.gender))
        ? (parsed.gender as ListingVisionSuggestion['gender'])
        : undefined,
      conditionId: cond.conditionId,
      conditionLabel: cond.conditionLabel,
      defects: typeof parsed.defects === 'string' ? parsed.defects : undefined,
      tagsVisible: parsed.tagsVisible === true,
      barcode: typeof parsed.barcode === 'string' ? parsed.barcode : undefined,
      skuOnLabel: typeof parsed.skuOnLabel === 'string' ? parsed.skuOnLabel : undefined,
      retailPrice: typeof parsed.retailPrice === 'string' ? parsed.retailPrice : undefined,
      uncertainFields: reviewFields.length ? [...new Set(reviewFields)] : undefined,
      reviewFields: reviewFields.length ? [...new Set(reviewFields)] : undefined,
      provider,
    }
}

export type ListingVisionAnalyzeOutcome =
  | { ok: true; suggestion: ListingVisionSuggestion }
  | { ok: false; code: 'no_readable_images' | 'openai_failed' | 'vision_failed'; detail?: string }

export async function analyzeListingFromImages(
  imageUrls: string[],
  opts?: { sellerHint?: string; userId?: string }
): Promise<ListingVisionAnalyzeOutcome> {
  const inputRefs = filterVisionInputImageRefs(imageUrls).slice(0, 5)
  const urls = await resolveVisionImagesForOpenAi(inputRefs)
  if (urls.length === 0) {
    return { ok: false, code: 'no_readable_images' }
  }

  const config = await getGulumenAiConfig()
  const started = Date.now()
  let lastOpenAiError: string | undefined

  if (config.openaiApiKey) {
    const hint = opts?.sellerHint?.trim()
    const appendix = await buildGulumenVisionPromptAppendix({ sellerHint: hint })
    const prompt = [
      appendix,
      VISION_JSON_PROMPT,
      hint ? `Seller optional hint (may help, do not trust over images): ${hint}` : '',
    ]
      .filter(Boolean)
      .join('\n\n')

    const vision = await gulumenOpenAiVisionJson({
      config,
      prompt,
      imageUrls: urls.slice(0, 3),
    })

    const latencyMs = Date.now() - started
    if (vision.ok) {
      const suggestion = await buildSuggestionFromJson(vision.json, 'gulumen_ai_openai')
      const pt = vision.usage?.promptTokens ?? 0
      const ct = vision.usage?.completionTokens ?? 0
      await logGulumenAiRequest({
        feature: 'auction_listing_vision',
        userId: opts?.userId,
        success: true,
        provider: 'openai',
        model: vision.model,
        promptTokens: pt,
        completionTokens: ct,
        latencyMs,
        estimatedCostUsd: estimateOpenAiCostUsd(vision.model, pt, ct),
      })
      return { ok: true, suggestion }
    }

    lastOpenAiError = vision.error
    await logGulumenAiRequest({
      feature: 'auction_listing_vision',
      userId: opts?.userId,
      success: false,
      provider: 'openai',
      model: config.visionModel,
      latencyMs,
      errorCode: vision.error,
    })
  }

  const ext = await suggestProductFromImageUrl(urls[0]!)
  if (ext.ok) {
    await logGulumenAiRequest({
      feature: 'auction_listing_vision',
      userId: opts?.userId,
      success: true,
      provider: 'gulumen_vision',
      model: null,
      latencyMs: Date.now() - started,
    })
    return {
      ok: true,
      suggestion: {
        brand: ext.brand,
        categoryPathSlugs: ext.category ? [ext.category] : undefined,
        title: ext.titleHint,
        provider: ext.provider,
        reviewFields: ['title', 'category', 'materials', 'size', 'colors'],
      },
    }
  }

  if (!isGulumenAiConfigured(getGulumenAiConfigFromEnv())) {
    await logGulumenAiRequest({
      feature: 'auction_listing_vision',
      userId: opts?.userId,
      success: false,
      provider: 'openai',
      errorCode: 'gulumen_ai_not_configured',
      latencyMs: Date.now() - started,
    })
    return { ok: false, code: 'vision_failed', detail: 'gulumen_ai_not_configured' }
  }

  return {
    ok: false,
    code: lastOpenAiError ? 'openai_failed' : 'vision_failed',
    detail: lastOpenAiError,
  }
}

/** @deprecated Use logGulumenAiRequest – megtartva a BÉTA dashboard kompatibilitására. */
export async function logAuctionVisionUsage(input: {
  userId: string
  imageCount: number
  provider: string
  imageFingerprint?: string
}) {
  if (!isDbConfigured()) return
  const estimatedCostUsd = input.imageCount * 0.002
  await prisma.auctionAiVisionLog.create({
    data: {
      userId: input.userId,
      imageCount: input.imageCount,
      provider: input.provider,
      estimatedCostUsd,
      imageFingerprint: input.imageFingerprint ?? null,
    },
  })
}

export async function getAuctionVisionStats() {
  const { getGulumenAiStats } = await import('@/lib/gulumen-ai/usage-log')
  const stats = await getGulumenAiStats()
  const vision = stats.byFeature.find((f) => f.feature === 'auction_listing_vision')
  return {
    total: vision?.count ?? 0,
    estimatedCostUsd: stats.estimatedCostUsd,
  }
}