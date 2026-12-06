import { PLACEHOLDER_IMAGE } from '@/lib/cdn'
import { isValidImageUrl, normalizeImageUrl, normalizeImageUrls } from '@/lib/product-images'

/** Nem termékfotó – ne borítóképnek. */
const NON_PRODUCT_IMAGE_RE =
  /(?:^|\/)(?:icon\.png|favicon|gulumen-mark(?:-inverse)?\.svg|placeholder-product\.svg)(?:\?|#|$)/i

export function isAuctionProductImageUrl(url: unknown): url is string {
  if (!isValidImageUrl(url)) return false
  const u = normalizeImageUrl(url)
  if (!u || u.startsWith('blob:') || u.startsWith('data:')) return false
  if (NON_PRODUCT_IMAGE_RE.test(u)) return false
  if (u === PLACEHOLDER_IMAGE) return false
  return true
}

/** Borítókép elöl, duplikátumok nélkül – csak betölthető termékfotók. */
export function buildAuctionListingGallery(
  coverImage: string | null | undefined,
  images: unknown
): string[] {
  const fromArray = normalizeImageUrls(images).filter(isAuctionProductImageUrl)
  const coverNorm =
    coverImage && isAuctionProductImageUrl(coverImage) ? normalizeImageUrl(coverImage) : ''
  if (coverNorm) {
    const rest = fromArray.filter((u) => u !== coverNorm)
    return [coverNorm, ...rest]
  }
  return fromArray
}

export function resolveAuctionListingCardImage(
  coverImage: string | null | undefined,
  images: unknown
): string | null {
  const gallery = buildAuctionListingGallery(coverImage, images)
  return gallery[0] ?? null
}

/** Mentés előtt: borító = első kép a sorban, tisztított URL-ek. */
export function normalizeAuctionListingImagesForPersist(input: {
  coverImage?: string | null
  images?: string[] | null
}): { coverImage: string | null; images: string[] } {
  const gallery = buildAuctionListingGallery(input.coverImage, input.images ?? [])
  return {
    coverImage: gallery[0] ?? null,
    images: gallery,
  }
}