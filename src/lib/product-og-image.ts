import type { Product } from '@/lib/data'
import { absoluteFirstPartyProductImages } from '@/lib/product-image-urls'
import { buildProductImageAlt } from '@/lib/product-image-alt'
import { isSaleActive } from '@/lib/storefront-config'
import { decodeProductSlug } from '@/lib/slug'

export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

function siteBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'https://gulumen.hu').replace(/\/$/, '')
}

export function getProductOgImagePath(slug: string): string {
  // Dekódolás előbb, hogy ne legyen dupla percent-encode (Mad%25C3%25A1…).
  return `/termek/${encodeURIComponent(decodeProductSlug(slug))}/opengraph-image`
}

export function getProductOgImageUrl(slug: string): string {
  return normalizeAbsoluteImageUrl(getProductOgImagePath(slug))
}

/**
 * Abszolút kép URL: Bunny CDN és egyéb https forrás változatlan; relatív path a shop originjéhez.
 * Soha nem prefixál dupla origin-t egy már abszolút URL elé.
 */
export function normalizeAbsoluteImageUrl(pathOrUrl: string | undefined | null): string {
  const fallback = `${siteBaseUrl()}/og-image.png`
  if (!pathOrUrl?.trim()) return fallback
  const trimmed = pathOrUrl.trim()
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  const base = siteBaseUrl()
  return `${base}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`
}

export function toAbsoluteAssetUrl(path: string | undefined | null): string {
  return normalizeAbsoluteImageUrl(path || `${siteBaseUrl()}/og-image.png`)
}

export type ProductOpenGraphImage = {
  url: string
  width?: number
  height?: number
  alt: string
}

export function buildProductOpenGraphImages(
  product: Pick<Product, 'slug' | 'image' | 'images' | 'colorImages'>,
  productName: string
): ProductOpenGraphImage[] {
  const alt = buildProductImageAlt(productName, { context: 'open-graph' })
  const images: ProductOpenGraphImage[] = [
    {
      url: getProductOgImageUrl(product.slug),
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      alt,
    },
  ]
  const cdnPrimary = absoluteFirstPartyProductImages(product, 1)[0]
  if (cdnPrimary && !images.some((img) => img.url === cdnPrimary)) {
    images.push({ url: cdnPrimary, alt })
  }
  return images
}

export function getProductDisplayPriceHuf(product: Product, now: Date = new Date()): number {
  if (isSaleActive(product, now) && product.discountPriceHuf != null) {
    return product.discountPriceHuf
  }
  return product.priceHuf
}

export function formatHufPrice(amount: number): string {
  return `${amount.toLocaleString('hu-HU')} Ft`
}

export function truncateProductName(name: string, maxLength = 72): string {
  if (name.length <= maxLength) return name
  return `${name.slice(0, maxLength - 1).trimEnd()}…`
}