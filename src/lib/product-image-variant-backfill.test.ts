import { describe, expect, it } from 'vitest'
import {
  canApplyVariantBackfill,
  parseBackfillArgs,
  planProductImageVariantBackfill,
} from './product-image-variant-backfill'

describe('product image variant backfill', () => {
  it('defaults to dry-run and requires an explicit apply flag', () => {
    expect(parseBackfillArgs([]).dryRun).toBe(true)
    expect(parseBackfillArgs([]).apply).toBe(false)
    expect(parseBackfillArgs(['--dry-run']).apply).toBe(false)
    expect(parseBackfillArgs(['--apply']).apply).toBe(true)
    expect(parseBackfillArgs(['--apply', '--dry-run']).apply).toBe(false)
    expect(canApplyVariantBackfill({})).toBe(false)
    expect(canApplyVariantBackfill({ ALLOW_PRODUCT_IMAGE_VARIANT_BACKFILL: '1' })).toBe(true)
  })

  it('plans variant paths beside studio originals and can restart after an id', () => {
    const plan = planProductImageVariantBackfill(
      [
        {
          productId: 'p1',
          url: 'https://gulumen.b-cdn.net/3d-termekek/iroda/naptarlap-tarto-1.webp?width=800',
        },
        { productId: 'p2', url: 'https://cdn.example/skip.jpg' },
        {
          productId: 'p3',
          url: 'https://gulumen.b-cdn.net/products/admin-1.webp',
        },
      ],
      { dryRun: true, limit: 10 }
    )
    expect(plan.dryRun).toBe(true)
    expect(plan.items).toHaveLength(2)
    expect(plan.items[0].variants.map((v) => v.storagePath)).toEqual([
      '3d-termekek/iroda/naptarlap-tarto-1-w400.webp',
      '3d-termekek/iroda/naptarlap-tarto-1-w800.webp',
      '3d-termekek/iroda/naptarlap-tarto-1-w1200.webp',
    ])
    expect(plan.skipped[0]?.reason).toBe('not_first_party')

    const restarted = planProductImageVariantBackfill(
      [
        { productId: 'p1', url: 'https://gulumen.b-cdn.net/products/a.webp' },
        { productId: 'p3', url: 'https://gulumen.b-cdn.net/products/admin-1.webp' },
      ],
      { dryRun: true, afterId: 'p1', limit: 10 }
    )
    expect(restarted.items.map((i) => i.productId)).toEqual(['p3'])
  })
})
