export const VISITOR_RATINGS_ENABLED = true

export const SITE_RATING_STORAGE_KEY = 'gulumen-visitor-site-rating'

export function productRatingStorageKey(productId: string): string {
  return `gulumen-visitor-product-rating:${productId}`
}

export type VisitorRatingRecord = {
  stars: number
  comment?: string
  savedAt: string
}

export function clampStars(value: number): number {
  if (!Number.isFinite(value)) return 0
  const rounded = Math.round(value)
  if (rounded < 1) return 0
  return Math.min(5, rounded)
}

export function isValidStoredRating(value: unknown): value is VisitorRatingRecord {
  if (value == null || typeof value !== 'object') return false
  const rec = value as VisitorRatingRecord
  return (
    typeof rec.savedAt === 'string' &&
    typeof rec.stars === 'number' &&
    rec.stars >= 1 &&
    rec.stars <= 5 &&
    (rec.comment === undefined || typeof rec.comment === 'string')
  )
}

export function parseStoredRating(raw: string | null): VisitorRatingRecord | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    return isValidStoredRating(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function serializeRating(record: VisitorRatingRecord): string {
  return JSON.stringify({
    stars: clampStars(record.stars),
    comment: record.comment?.trim() ? record.comment.trim() : undefined,
    savedAt: record.savedAt,
  })
}

export function storageKeyForVariant(variant: 'site' | 'product', productId?: string): string | null {
  if (variant === 'site') return SITE_RATING_STORAGE_KEY
  if (!productId?.trim()) return null
  return productRatingStorageKey(productId)
}