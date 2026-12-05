import { describe, expect, it } from 'vitest'
import { buildProductGallery } from '@/lib/product-images'

describe('buildProductGallery', () => {
  it('prefers images array order when non-empty', () => {
    expect(buildProductGallery('/cover.jpg', ['/b.jpg', '/a.jpg'])).toEqual(['/b.jpg', '/a.jpg'])
  })

  it('falls back to main image when images empty', () => {
    expect(buildProductGallery('/only.jpg', [])).toEqual(['/only.jpg'])
  })
})