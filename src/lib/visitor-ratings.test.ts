import { describe, expect, it } from 'vitest'
import {
  VISITOR_RATINGS_ENABLED,
  clampStars,
  parseStoredRating,
  productRatingStorageKey,
  serializeRating,
  storageKeyForVariant,
} from './visitor-ratings'

describe('visitor ratings', () => {
  it('is enabled for the storefront', () => {
    expect(VISITOR_RATINGS_ENABLED).toBe(true)
  })

  it('clamps star values between 1 and 5', () => {
    expect(clampStars(0)).toBe(0)
    expect(clampStars(1.2)).toBe(1)
    expect(clampStars(3.6)).toBe(4)
    expect(clampStars(9)).toBe(5)
  })

  it('parses and serializes stored ratings', () => {
    const raw = serializeRating({ stars: 4, comment: '  Szuper  ', savedAt: '2026-01-01T00:00:00.000Z' })
    const parsed = parseStoredRating(raw)
    expect(parsed?.stars).toBe(4)
    expect(parsed?.comment).toBe('Szuper')
  })

  it('rejects invalid storage payloads', () => {
    expect(parseStoredRating(null)).toBeNull()
    expect(parseStoredRating('{"stars":9}')).toBeNull()
    expect(parseStoredRating('not-json')).toBeNull()
  })

  it('builds stable storage keys', () => {
    expect(storageKeyForVariant('site')).toBe('gulumen-visitor-site-rating')
    expect(storageKeyForVariant('product', 'p-1')).toBe(productRatingStorageKey('p-1'))
    expect(storageKeyForVariant('product')).toBeNull()
  })
})