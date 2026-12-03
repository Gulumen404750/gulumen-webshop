import { describe, expect, it } from 'vitest'
import {
  buildProductJsonLd,
  jsonLdOfferAvailability,
  jsonLdOfferPriceHuf,
  jsonLdSku,
} from './product-json-ld'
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
    image: '',
    images: [],
    description: 'Leírás',
    stock: -1,
    ...partial,
  }
}

describe('buildProductJsonLd', () => {
  it('includes first-party CDN images and omits hotlinks', () => {
    const schema = buildProductJsonLd(
      product({
        image: 'https://cdn.supplier.example/hot.jpg',
        images: ['https://gulumen.b-cdn.net/products/rolltop.webp', 'https://i.imgur.com/nope.png'],
      })
    )
    expect(schema.image).toBe('https://gulumen.b-cdn.net/products/rolltop.webp')
  })

  it('absolutizes local /img paths', () => {
    const schema = buildProductJsonLd(
      product({
        image: '/img/rolltop-fekete-1.png',
        images: ['/img/rolltop-fekete-1.png'],
      })
    )
    expect(typeof schema.image).toBe('string')
    expect(String(schema.image)).toMatch(/\/img\/rolltop-fekete-1\.png$/)
  })

  it('omits image when only external hotlinks exist', () => {
    const schema = buildProductJsonLd(
      product({
        image: 'https://cdn.supplier.example/hot.jpg',
        images: ['https://cdn.supplier.example/hot.jpg'],
      })
    )
    expect(schema).not.toHaveProperty('image')
  })

  it('uses GUL sku when present and completes Offer fields', () => {
    const schema = buildProductJsonLd(
      product({
        sku: 'GUL-0000001454',
        stock: 0,
        priceHuf: 12000,
        discountPriceHuf: 9900,
        onSale: true,
        saleStartAt: '2020-01-01T00:00:00.000Z',
        saleEndAt: '2030-01-01T00:00:00.000Z',
      })
    )
    expect(schema.sku).toBe('GUL-0000001454')
    expect(schema.offers.priceCurrency).toBe('HUF')
    expect(schema.offers.price).toBe(9900)
    expect(schema.offers.availability).toBe('https://schema.org/OutOfStock')
    expect(schema.offers.url).toMatch(/\/termek\/rolltop$/)
  })
})

describe('jsonLdSku', () => {
  it('falls back to product id', () => {
    expect(jsonLdSku(product({}))).toBe('p1')
  })
})

describe('jsonLdOfferAvailability', () => {
  it('marks sourcing deals as limited', () => {
    expect(jsonLdOfferAvailability(product({ type: 'sourcing_deal' }))).toBe(
      'https://schema.org/LimitedAvailability'
    )
  })
})

describe('jsonLdOfferPriceHuf', () => {
  it('respects active sale window', () => {
    const now = new Date('2025-06-01T12:00:00.000Z')
    expect(
      jsonLdOfferPriceHuf(
        product({
          priceHuf: 10000,
          discountPriceHuf: 8000,
          onSale: true,
          saleStartAt: '2025-01-01T00:00:00.000Z',
          saleEndAt: '2025-12-31T23:59:59.000Z',
        }),
        now
      )
    ).toBe(8000)
  })
})