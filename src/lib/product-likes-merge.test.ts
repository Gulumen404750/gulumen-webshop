import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { mergeLikesResponse, recordLike } from './product-likes-merge'

const start = { counts: { a: 3, b: 1 }, liked: { a: false, b: true } }

describe('kedvelésszámok közös tárolója', () => {
  it('kedvelés után a visszalépő kártya az új számot kapja', () => {
    const next = recordLike(start, 'a', { likesCount: 4, liked: true })
    expect(next.counts.a).toBe(4)
    expect(next.liked.a).toBe(true)
    expect(next.counts.b).toBe(1)
    expect(recordLike(start, 'a', { liked: true }).counts.a).toBe(3)
  })

  it('a kedvelés előtt indult lekérés nem írja vissza a régi számot', () => {
    const liked = recordLike(start, 'a', { likesCount: 4, liked: true })
    const merged = mergeLikesResponse(
      liked,
      ['a', 'b'],
      { counts: { a: 3, b: 2 }, likedIds: [] },
      new Set(['a'])
    )
    expect(merged.counts).toEqual({ a: 4, b: 2 })
    expect(merged.liked).toEqual({ a: true, b: false })
  })

  it('a kedvelés gombja a szerver válaszát a közös tárolóba írja', () => {
    const hook = readFileSync(join(process.cwd(), 'src/hooks/useProductLikeToggle.ts'), 'utf-8')
    expect(hook).toContain('recordLike?.(prod.id, data)')
  })
})
