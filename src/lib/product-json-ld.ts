import type { Product } from '@/lib/data'
import { categories, getDisplayStock, getProductDescription, isUnlimitedStock } from '@/lib/data'
import { absoluteFirstPartyProductImages } from '@/lib/product-image-urls'
import { isSaleActive } from '@/lib/storefront-config'

const BASE_URL = (process.env.NEXT_PUBLIC_APP_URL || 'https://www.gulumen.com').replace(/\/$/, '')

export type ProductJsonLd = {
  '@context': string
  '@type': 'Product'
  name: string
  description: string
  image?: string | string[]
  sku: string
  category?: string
  brand: { '@type': string; name: string }
  offers: {
    '@type': string
    price: number
    priceCurrency: string
    availability: string
    url: string
  }
}

export function jsonLdSku(product: Product): string {
  const sku = product.sku?.trim()
  return sku && sku.length > 0 ? sku : product.id
}

export function jsonLdOfferAvailability(product: Product): string {
  if (product.type === 'sourcing_deal') {
    return 'https://schema.org/LimitedAvailability'
  }
  const stock = getDisplayStock(product)
  if (!isUnlimitedStock(product) && stock <= 0) {
    return 'https://schema.org/OutOfStock'
  }
  return 'https://schema.org/InStock'
}

export function jsonLdOfferPriceHuf(product: Product, now: Date = new Date()): number {
  if (isSaleActive(product, now) && product.discountPriceHuf != null) {
    return product.discountPriceHuf
  }
  return product.priceHuf
}

export function buildProductJsonLd(product: Product, now: Date = new Date()): ProductJsonLd {
  const priceHuf = jsonLdOfferPriceHuf(product, now)
  const cat = categories.find((c) => c.slug === product.category)
  const images = absoluteFirstPartyProductImages(product)
  const schema: ProductJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: getProductDescription(product, 'hu') || product.name,
    sku: jsonLdSku(product),
    brand: { '@type': 'Brand', name: 'Gulumen' },
    offers: {
      '@type': 'Offer',
      price: priceHuf,
      priceCurrency: 'HUF',
      availability: jsonLdOfferAvailability(product),
      url: `${BASE_URL}/termek/${product.slug}`,
    },
  }
  if (images.length === 1) schema.image = images[0]
  else if (images.length > 1) schema.image = images
  if (cat) schema.category = cat.name
  return schema
}