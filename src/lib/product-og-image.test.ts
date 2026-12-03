import { describe, expect, it } from 'vitest'
import {
  buildProductOpenGraphImages,
  getProductOgImageUrl,
  normalizeAbsoluteImageUrl,
} from './product-og-image'
import type { Product } from '@/lib/data'

function product(partial: Partial<Product>): Product {
  return {
    id: 'p1',
    name: 'Rolltop',
    nameEn: 'Rolltop',
    slug: 'rolltop',
    priceHuf: 10000,
    priceEur: 25,
    condition: 'Új',
    category: 'hatizsak',
    image: 'https://gulumen.b-cdn.net/products/rolltop.webp',
    images: [],
    description: 'Leírás',
    stock: 5,
    ...partial,
  }
}

describe('normalizeAbsoluteImageUrl', () => {
  it('leaves Bunny CDN URLs unchanged', () => {
    const url = 'https://gulumen.b-cdn.net/products/a.webp'
    expect(normalizeAbsoluteImageUrl(url)).toBe(url)
  })

  it('does not double-prefix absolute URLs', () => {
    const url = 'https://www.gulumen.hu/termek/x/opengraph-image'
    expect(normalizeAbsoluteImageUrl(url)).toBe(url)
  })

  it('absolutizes relative shop paths', () => {
    expect(normalizeAbsoluteImageUrl('/img/a.png')).toMatch(/\/img\/a\.png$/)
  })
})

describe('getProductOgImageUrl', () => {
  it('returns absolute opengraph route', () => {
    expect(getProductOgImageUrl('rolltop')).toMatch(/\/termek\/rolltop\/opengraph-image$/)
    expect(getProductOgImageUrl('rolltop')).toMatch(/^https?:\/\//)
  })
})

describe('buildProductOpenGraphImages', () => {
  it('includes dynamic OG image and CDN product photo without double origin', () => {
    const images = buildProductOpenGraphImages(product({}), 'Rolltop hátizsák')
    expect(images.length).toBeGreaterThanOrEqual(2)
    expect(images[0].url).toMatch(/opengraph-image$/)
    expect(images[1].url).toBe('https://gulumen.b-cdn.net/products/rolltop.webp')
    expect(images[0].alt).toBe('Rolltop hátizsák – Gulumen')
    expect(images.some((img) => img.url.includes('https://https://'))).toBe(false)
  })
})