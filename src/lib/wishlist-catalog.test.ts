import { describe, expect, it } from 'vitest'
import {
  getWishlistAvailability,
  isWishlistCounterItem,
  partitionWishlistProducts,
} from '@/lib/wishlist-catalog'
import type { Product } from '@/lib/data'

const base = (patch: Partial<Product> = {}): Product =>
  ({
    id: 'p1',
    slug: 'p1',
    name: 'Test',
    priceHuf: 1000,
    priceEur: 3,
    category: '3d-nyomtatott',
    type: 'stock',
    active: true,
    archived: false,
    stock: 5,
    ...patch,
  }) as Product

describe('wishlist-catalog', () => {
  it('marks archived/inactive as hidden', () => {
    expect(getWishlistAvailability(base({ archived: true }))).toBe('hidden')
    expect(getWishlistAvailability(base({ active: false }))).toBe('hidden')
  })

  it('marks out of stock as unavailable but countable items exclude it', () => {
    const p = base({ stock: 0, category: 'outlet' })
    expect(getWishlistAvailability(p)).toBe('unavailable')
    expect(isWishlistCounterItem(p)).toBe(false)
  })

  it('partitions ordered ids and counts available', () => {
    const products = [
      base({ id: 'a', stock: 2, category: 'outlet' }),
      base({ id: 'b', stock: 0, category: 'outlet' }),
      base({ id: 'c', active: false }),
    ]
    const r = partitionWishlistProducts(['a', 'b', 'c', 'missing'], products)
    expect(r.visibleIds).toEqual(['a', 'b'])
    expect(r.availableCount).toBe(1)
    expect(r.hiddenIds).toContain('c')
    expect(r.hiddenIds).toContain('missing')
  })
})