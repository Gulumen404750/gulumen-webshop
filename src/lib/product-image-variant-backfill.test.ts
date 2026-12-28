import { describe, expect, it } from 'vitest'
import {
  canApplyVariantBackfill,
  parseBackfillArgs,
  planProductImageVariantBackfill,
  runVariantBackfill,
  type RemoteFile,
} from './product-image-variant-backfill'

const cdn = (path: string) => `https://gulumen.b-cdn.net/${path}`

/** Szimulált CDN: fájlnév → módosítás ideje. */
function fakeCdn(files: Record<string, number>, broken: string[] = []) {
  const probe = async (url: string): Promise<RemoteFile> => {
    const path = url.slice(cdn('').length)
    return path in files
      ? { exists: true, modified: files[path] }
      : { exists: false, modified: null }
  }
  const make = async (item: { storagePath: string; variants: Array<{ width: number; storagePath: string }> }, widths: number[]) => {
    if (broken.includes(item.storagePath)) throw new Error('sérült kép')
    for (const v of item.variants) if (widths.includes(v.width)) files[v.storagePath] = 100
  }
  return { probe, make }
}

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

  it('plans variant paths beside studio originals and skips foreign images', () => {
    const plan = planProductImageVariantBackfill([
      { productId: 'p1', url: cdn('3d-termekek/iroda/naptarlap-tarto-1.webp?width=800') },
      { productId: 'p2', url: 'https://cdn.example/skip.jpg' },
      { productId: 'p3', url: cdn('products/admin-1.webp') },
    ])
    expect(plan.items).toHaveLength(2)
    expect(plan.items[0].variants.map((v) => v.storagePath)).toEqual([
      '3d-termekek/iroda/naptarlap-tarto-1-w400.webp',
      '3d-termekek/iroda/naptarlap-tarto-1-w800.webp',
      '3d-termekek/iroda/naptarlap-tarto-1-w1200.webp',
    ])
    expect(plan.skipped[0]?.reason).toBe('not_first_party')
  })

  it('stops at a product boundary, so the next run never repeats images', async () => {
    const products = [
      { id: 'p1', image: cdn('a1.webp'), images: [cdn('a2.webp'), cdn('a3.webp')], images360: [cdn('a4.webp')] },
      { id: 'p2', image: cdn('b1.webp') },
    ]
    const files = { 'a1.webp': 1, 'a2.webp': 1, 'a3.webp': 1, 'a4.webp': 1, 'b1.webp': 1 }
    const first = await runVariantBackfill(products, { dryRun: true, limit: 2 }, fakeCdn({ ...files }))
    expect(first.todo.map((t) => t.originalUrl)).toEqual(['a1', 'a2', 'a3', 'a4'].map((n) => cdn(`${n}.webp`)))
    expect(first.nextAfterId).toBe('p1')
    expect(first.uploaded).toEqual([])
    const second = await runVariantBackfill(
      products,
      { dryRun: true, limit: 2, afterId: first.nextAfterId },
      fakeCdn({ ...files })
    )
    expect(second.todo.map((t) => t.originalUrl)).toEqual([cdn('b1.webp')])
    expect(second.nextAfterId).toBeNull()
  })

  it('skips finished variants, finds new products and replaced originals', async () => {
    const files: Record<string, number> = { 'a.webp': 1, 'b.webp': 1 }
    const sim = fakeCdn(files)
    const run = (products: Array<{ id: string; image: string }>) =>
      runVariantBackfill(products, { dryRun: false, limit: 50 }, sim)
    const a = { id: 'p1', image: cdn('a.webp') }
    const b = { id: 'p2', image: cdn('b.webp') }
    expect((await run([a])).uploaded).toHaveLength(3)
    expect((await run([a])).todo).toEqual([])
    expect((await run([a, b])).todo.map((t) => t.productId)).toEqual(['p2'])
    files['a.webp'] = 200
    expect((await run([a, b])).todo.map((t) => t.productId)).toEqual(['p1'])
    delete files['b-w800.webp']
    files['a.webp'] = 1
    expect((await run([a, b])).uploaded).toEqual(['b-w800.webp'])
  })

  it('one broken image does not stop the rest', async () => {
    const products = ['a', 'b', 'c'].map((n) => ({ id: n, image: cdn(`${n}.webp`) }))
    const result = await runVariantBackfill(
      products,
      { dryRun: false, limit: 50 },
      fakeCdn({ 'a.webp': 1, 'c.webp': 1 }, ['a.webp'])
    )
    expect(result.failed.map((f) => f.productId)).toEqual(['a', 'b'])
    expect(result.uploaded).toHaveLength(3)
  })
})
