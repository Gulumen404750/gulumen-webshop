import { describe, expect, it } from 'vitest'
import { PLACEHOLDER_IMAGE } from '@/lib/cdn'
import { resolveProductCardImageSrc } from './card-image'

describe('resolveProductCardImageSrc', () => {
  it('uses the listing image when one is set', () => {
    const src = resolveProductCardImageSrc({
      image: 'https://gulumen.b-cdn.net/3d-termekek/konyha/a-1.webp',
      images: ['https://gulumen.b-cdn.net/3d-termekek/konyha/gallery.webp'],
    })
    expect(src).toContain('/3d-termekek/konyha/a-1.webp')
    expect(src).not.toContain('gallery.webp')
  })

  it('falls back to the first gallery image the product page uses', () => {
    const src = resolveProductCardImageSrc({
      image: '   ',
      images: ['https://gulumen.b-cdn.net/3d-termekek/otthon/elso.webp'],
    })
    expect(src).toContain('/3d-termekek/otthon/elso.webp')
  })

  it('uses the placeholder only when there is no image at all', () => {
    expect(resolveProductCardImageSrc({ image: '', images: [] })).toBe(PLACEHOLDER_IMAGE)
    expect(resolveProductCardImageSrc({})).toBe(PLACEHOLDER_IMAGE)
  })
})
