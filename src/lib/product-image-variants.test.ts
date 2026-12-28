import { describe, expect, it } from 'vitest'
import {
  buildProductCardImageSources,
  canHaveProductImageVariants,
  isProductImageVariantUrl,
  productImageVariantUrl,
  storagePathFromImageUrl,
  stripImageOptimizerParams,
  variantFilenameForOriginal,
} from './product-image-variants'

const STUDIO =
  'https://gulumen.b-cdn.net/3d-termekek/iroda/naptarlap-tarto-1.webp'

describe('product image variant naming', () => {
  it('builds -w400/-w800/-w1200.webp next to a studio original', () => {
    expect(productImageVariantUrl(STUDIO, 400)).toBe(
      'https://gulumen.b-cdn.net/3d-termekek/iroda/naptarlap-tarto-1-w400.webp'
    )
    expect(productImageVariantUrl(STUDIO, 800)).toBe(
      'https://gulumen.b-cdn.net/3d-termekek/iroda/naptarlap-tarto-1-w800.webp'
    )
    expect(productImageVariantUrl(STUDIO, 1200)).toBe(
      'https://gulumen.b-cdn.net/3d-termekek/iroda/naptarlap-tarto-1-w1200.webp'
    )
    expect(variantFilenameForOriginal('admin-1.webp', 800)).toBe('admin-1-w800.webp')
  })

  it('strips ineffective Bunny ?width= query and does not nest variant suffixes', () => {
    const withQuery = `${STUDIO}?width=800&quality=75`
    expect(stripImageOptimizerParams(withQuery)).toBe(STUDIO)
    expect(productImageVariantUrl(withQuery, 800)).toBe(
      'https://gulumen.b-cdn.net/3d-termekek/iroda/naptarlap-tarto-1-w800.webp'
    )
    const already = productImageVariantUrl(STUDIO, 800)
    expect(isProductImageVariantUrl(already)).toBe(true)
    expect(productImageVariantUrl(already, 400)).toBe(already)
  })

  it('maps jpg originals to webp variant filenames', () => {
    expect(productImageVariantUrl('https://gulumen.b-cdn.net/products/foo.jpg', 400)).toBe(
      'https://gulumen.b-cdn.net/products/foo-w400.webp'
    )
  })

  it('reads the storage path from a pull-zone URL', () => {
    expect(storagePathFromImageUrl(`${STUDIO}?width=800`)).toBe(
      '3d-termekek/iroda/naptarlap-tarto-1.webp'
    )
  })
})

describe('product card srcset fallback', () => {
  it('uses Bunny srcset for first-party cards and keeps the original as src', () => {
    const card = buildProductCardImageSources(`${STUDIO}?width=800&quality=75`)
    expect(card.original).toBe(STUDIO)
    expect(card.src).toBe(STUDIO)
    expect(card.srcSet).toContain('naptarlap-tarto-1-w400.webp 400w')
    expect(card.srcSet).toContain('naptarlap-tarto-1-w800.webp 800w')
    expect(card.srcSet).toContain('naptarlap-tarto-1-w1200.webp 1200w')
    expect(card.src).not.toContain('/_next/image')
    expect(card.srcSet).not.toContain('width=800')
  })

  it('falls back to the original when variants cannot exist', () => {
    const external = buildProductCardImageSources('https://cdn.example/photo.jpg')
    expect(external.src).toBe('https://cdn.example/photo.jpg')
    expect(external.srcSet).toBeUndefined()
    expect(canHaveProductImageVariants('https://cdn.example/photo.jpg')).toBe(false)
    const local = buildProductCardImageSources('/img/3d-noveny-kotozo.png')
    expect(local.src).toBe('/img/3d-noveny-kotozo.png')
    expect(local.srcSet).toBeUndefined()
  })

  it('empty input stays on the placeholder so a card image slot is never blank-broken', () => {
    const empty = buildProductCardImageSources('')
    expect(empty.src).toBe('/img/placeholder-product.svg')
    expect(empty.srcSet).toBeUndefined()
  })
})
