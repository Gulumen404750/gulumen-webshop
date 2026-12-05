import { describe, expect, it } from 'vitest'
import { buildVariantsCsv, parseVariantsCsv } from '@/lib/shop-variants-csv'

describe('shop-variants-csv', () => {
  it('round-trips basic row', () => {
    const csv = buildVariantsCsv([
      {
        productId: 'p1',
        sku: 'BK-28',
        size: '28',
        label: null,
        stock: 5,
        purchaseCostHuf: 8000,
        priceHuf: 12000,
        priceEur: null,
        active: true,
      },
    ])
    const { rows, errors } = parseVariantsCsv(csv)
    expect(errors).toEqual([])
    expect(rows[0]?.sku).toBe('BK-28')
    expect(rows[0]?.stock).toBe(5)
  })
})