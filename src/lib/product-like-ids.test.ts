import { describe, expect, it } from 'vitest'
import { MAX_LIKE_BATCH, parseProductLikeIds } from '@/lib/product-like-ids'

describe('parseProductLikeIds', () => {
  it('returns an empty list for a missing query', () => {
    expect(parseProductLikeIds(null)).toEqual([])
    expect(parseProductLikeIds('')).toEqual([])
    expect(parseProductLikeIds(' , , ')).toEqual([])
  })

  it('trims, dedupes and keeps cuid-style ids', () => {
    expect(parseProductLikeIds(' 3d-1,3d-2, 3d-1 ,clh0abc_DEF-9 ')).toEqual([
      '3d-1',
      '3d-2',
      'clh0abc_DEF-9',
    ])
  })

  it('drops ids that are too long or contain unexpected characters', () => {
    const tooLong = 'a'.repeat(129)
    expect(parseProductLikeIds(`${tooLong},ok,bad id,a/b`)).toEqual(['ok'])
  })

  it('caps the batch so one request cannot ask for the whole catalog', () => {
    const raw = Array.from({ length: MAX_LIKE_BATCH + 25 }, (_, i) => `p${i}`).join(',')
    const ids = parseProductLikeIds(raw)
    expect(ids).toHaveLength(MAX_LIKE_BATCH)
    expect(ids[0]).toBe('p0')
    expect(ids[MAX_LIKE_BATCH - 1]).toBe(`p${MAX_LIKE_BATCH - 1}`)
  })
})
