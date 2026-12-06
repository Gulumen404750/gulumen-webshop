import { describe, expect, it } from 'vitest'
import {
  buildAuctionListingGallery,
  isAuctionProductImageUrl,
  normalizeAuctionListingImagesForPersist,
} from '@/lib/auction-listing-images'

describe('auction-listing-images', () => {
  it('skips logo/placeholder as product photo', () => {
    expect(isAuctionProductImageUrl('/icon.png')).toBe(false)
    expect(isAuctionProductImageUrl('https://www.gulumen.com/icon.png')).toBe(false)
    expect(isAuctionProductImageUrl('https://gulumen.b-cdn.net/products/a.webp')).toBe(true)
  })

  it('prefers valid cover then falls back to images array', () => {
    const g = buildAuctionListingGallery('/icon.png', [
      'https://gulumen.b-cdn.net/products/one.webp',
      'https://gulumen.b-cdn.net/products/two.webp',
    ])
    expect(g).toEqual([
      'https://gulumen.b-cdn.net/products/one.webp',
      'https://gulumen.b-cdn.net/products/two.webp',
    ])
  })

  it('persists cover as first gallery image', () => {
    const p = normalizeAuctionListingImagesForPersist({
      coverImage: 'https://gulumen.b-cdn.net/products/c.webp',
      images: [
        'https://gulumen.b-cdn.net/products/c.webp',
        'https://gulumen.b-cdn.net/products/d.webp',
      ],
    })
    expect(p.coverImage).toBe('https://gulumen.b-cdn.net/products/c.webp')
    expect(p.images).toHaveLength(2)
  })
})