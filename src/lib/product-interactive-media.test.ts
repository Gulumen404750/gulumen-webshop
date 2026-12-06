import { describe, expect, it } from 'vitest'
import {
  auditProduct360Catalog,
  MIN_USABLE_360_FRAMES,
  productHasInteractiveSpin,
  resolveProductInteractiveMedia,
} from '@/lib/product-interactive-media'

describe('product-interactive-media', () => {
  it('prefers GLB over sparse frames', () => {
    const r = resolveProductInteractiveMedia({
      slug: 'x',
      modelUrl: 'https://cdn/x.glb',
      images360: ['/a.png'],
    })
    expect(r.kind).toBe('glb')
  })

  it('requires minimum frame count', () => {
    const frames = Array.from({ length: MIN_USABLE_360_FRAMES }, (_, i) => `/f${i}.png`)
    expect(resolveProductInteractiveMedia({ slug: 'y', images360: frames }).kind).toBe('frames360')
    expect(productHasInteractiveSpin({ slug: 'z', images360: ['/one.png'] })).toBe(false)
  })

  it('audits stock products', () => {
    const { withMedia, missing } = auditProduct360Catalog([
      { id: '1', slug: 'a', name: 'A', modelUrl: '/m.glb', type: 'stock', active: true, archived: false },
      { id: '2', slug: 'b', name: 'B', type: 'stock', active: true, archived: false },
    ])
    expect(withMedia).toHaveLength(1)
    expect(missing).toHaveLength(1)
  })
})