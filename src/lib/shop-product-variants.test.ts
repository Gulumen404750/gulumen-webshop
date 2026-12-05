import { describe, expect, it } from 'vitest'
import { computeVariantProfit } from '@/lib/shop-product-variants'

describe('shop-product-variants', () => {
  it('computes margin', () => {
    const p = computeVariantProfit(10_000, 6_000)
    expect(p?.marginHuf).toBe(4_000)
    expect(p?.marginPercent).toBe(40)
  })
})