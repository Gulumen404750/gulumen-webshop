import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import { fingerprintImageUrls } from '@/lib/auction-vision-fingerprint'
import { normalizeImageUrl } from '@/lib/product-images'
import {
  filterVisionInputImageRefs,
  toVisionAccessibleImageUrls,
} from '@/lib/vision-image-urls'
import type { ListingProductDraft } from '@/components/auction/AuctionListingProductStep'

/** Szerveren elemzhető URL-ek (feltöltött CDN / uploads – nem blob). */
export function visionReadyListingImageUrls(urls: string[]): string[] {
  return filterVisionInputImageRefs(urls.map((u) => normalizeImageUrl(u))).slice(0, 5)
}

export function listingVisionFingerprint(urls: string[]): string {
  const ready = visionReadyListingImageUrls(urls)
  return fingerprintImageUrls(toVisionAccessibleImageUrls(ready))
}

export function applyListingVisionSuggestion(
  draft: ListingProductDraft,
  s: ListingVisionSuggestion,
  fingerprint: string
): ListingProductDraft {
  const touched = draft.touched
  const next = { ...draft }
  if (!touched.title && s.title) next.title = s.title
  if (!touched.brand && s.brand) next.brand = s.brand
  if (!touched.productModel && s.productModel) next.productModel = s.productModel
  if (!touched.size && s.size) next.size = s.size
  if (!touched.colorIds && s.colorIds?.length) next.colorIds = s.colorIds
  if (!touched.materials && s.materials?.length) next.materials = s.materials
  if (!touched.conditionId && s.conditionId) next.conditionId = s.conditionId
  if (!touched.defects && s.defects) next.defects = s.defects
  if (!touched.categoryNodeId && s.categoryNodeId) next.categoryNodeId = s.categoryNodeId
  // Leírás: kizárólag hirdető – AI soha nem írja felül és nem tölti ki.
  next.aiVisionCache = { fingerprint, suggestion: stripDescriptionFromSuggestion(s), analyzedAt: new Date().toISOString() }
  return next
}

export function stripDescriptionFromSuggestion(s: ListingVisionSuggestion): ListingVisionSuggestion {
  const { description: _d, ...rest } = s
  const reviewFields = s.reviewFields?.filter((f) => f !== 'description')
  const uncertainFields = s.uncertainFields?.filter((f) => f !== 'description')
  return {
    ...rest,
    reviewFields: reviewFields?.length ? reviewFields : undefined,
    uncertainFields: uncertainFields?.length ? uncertainFields : undefined,
  }
}

export async function requestListingVisionAnalyze(input: {
  imageUrls: string[]
  sellerHint?: string
}): Promise<
  | { ok: true; suggestion: ListingVisionSuggestion; fingerprint: string }
  | { ok: false; error: string; message?: string }
> {
  const ready = visionReadyListingImageUrls(input.imageUrls)
  if (ready.length === 0) {
    return { ok: false, error: 'missing_image_urls' }
  }
  const res = await fetch('/api/me/auction/vision/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrls: ready,
      sellerHint: input.sellerHint || undefined,
    }),
  })
  const data = (await res.json()) as {
    suggestion?: ListingVisionSuggestion
    fingerprint?: string
    error?: string
    message?: string
  }
  if (!res.ok) {
    return { ok: false, error: data.error ?? 'failed', message: data.message }
  }
  if (!data.suggestion) return { ok: false, error: 'failed' }
  const fingerprint = data.fingerprint ?? listingVisionFingerprint(ready)
  return {
    ok: true,
    suggestion: stripDescriptionFromSuggestion(data.suggestion),
    fingerprint,
  }
}