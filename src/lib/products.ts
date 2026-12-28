/**
 * Termékek betöltése adatbázisból (storefront). mockProducts fallback csak
 * NODE_ENV=development + nincs DATABASE_URL esetén – lásd data.ts async API-k.
 */
import { prisma, isDbConfigured } from '@/lib/prisma'
import type { Product, Condition } from '@/lib/data'
import { normalizeColorImages, normalizeColorVariants } from '@/lib/filamentColors'
import { buildProductGallery, normalizeImageUrl, isValidImageUrl } from '@/lib/product-images'
import {
  sanitizeColorImagesMedia,
  sanitizeMediaUrl,
  sanitizeMediaUrlList,
} from '@/lib/sanitize-media-url'
import { shopColorsForProduct } from '@/lib/shop-colors'
import { productSlugLookupCandidates } from '@/lib/slug'

function mapCondition(c: string): Condition {
  const allowed: Condition[] = ['Új', 'Új, címkés', 'Új kinézetű', 'Kiváló', 'Jó']
  return allowed.includes(c as Condition) ? (c as Condition) : 'Új'
}

function dbProductToProduct(row: {
  id: string
  slug: string
  name: string
  nameEn: string | null
  nameDe: string | null
  nameRo: string | null
  description_hu: string
  description_en: string
  description_de: string
  description_ro: string
  condition: string
  category: string
  image: string
  images: string[]
  images360: string[]
  colorImages?: unknown
  modelUrl: string | null
  priceHuf: number
  priceEur: number
  discountPriceHuf: number | null
  discountPriceEur: number | null
  stock: number
  variants: unknown
  materials?: string[]
  isNew: boolean
  onSale: boolean
  active: boolean
  archived: boolean
  saleStartAt: Date | null
  saleEndAt: Date | null
  isColorable: boolean
  likesCount: number
  type: string
  sourcingEnabled: boolean
  dealStartAt: Date | null
  dealEndAt: Date | null
  previewFrom: Date | null
  maxOrders: number | null
  sourcingStatus: string | null
  sku?: string | null
}): Product {
  const variants = row.variants as { size?: string; color?: string }[] | null
  const descEn = row.description_en || row.description_hu || row.description_de || row.description_ro
  const shopColors = shopColorsForProduct(row)
  const colorVariants = shopColors.length > 0 ? shopColors : normalizeColorVariants(row.colorImages)
  const colorImages = normalizeColorImages(row.colorImages)
  const mainImageRaw =
    typeof row.image === 'string' && isValidImageUrl(normalizeImageUrl(row.image))
      ? normalizeImageUrl(row.image)
      : ''
  const mainImage = sanitizeMediaUrl(mainImageRaw, 'public')
  const gallery = sanitizeMediaUrlList(buildProductGallery(mainImageRaw, row.images), 'public')
  const images360Sanitized = row.images360?.length
    ? sanitizeMediaUrlList(
        row.images360.filter((u) => typeof u === 'string' && u.trim()),
        'public'
      )
    : undefined
  const colorImagesSanitized =
    colorVariants.length > 0
      ? (sanitizeColorImagesMedia(colorVariants, 'public') as typeof colorVariants)
      : Object.keys(colorImages).length > 0
        ? (sanitizeColorImagesMedia(colorImages, 'public') as typeof colorImages)
        : undefined
  const modelUrlSanitized =
    row.modelUrl != null ? sanitizeMediaUrl(row.modelUrl, 'public') || undefined : undefined
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    nameEn: row.nameEn ?? row.name,
    nameDe: row.nameDe ?? undefined,
    nameRo: row.nameRo ?? undefined,
    description: descEn,
    description_hu: row.description_hu || undefined,
    description_en: row.description_en || undefined,
    description_de: row.description_de || undefined,
    description_ro: row.description_ro || undefined,
    condition: mapCondition(row.condition),
    category: row.category,
    image: mainImage || gallery[0] || sanitizeMediaUrl(row.image, 'public') || '',
    images: gallery,
    images360: images360Sanitized?.length ? images360Sanitized : undefined,
    colorImages:
      colorVariants.length > 0
        ? (colorImagesSanitized as typeof colorVariants)
        : Object.keys(colorImages).length > 0
          ? (colorImagesSanitized as typeof colorImages)
          : undefined,
    modelUrl: modelUrlSanitized,
    priceHuf: row.priceHuf,
    priceEur: row.priceEur,
    discountPriceHuf: row.discountPriceHuf ?? undefined,
    discountPriceEur: row.discountPriceEur ?? undefined,
    stock: row.stock,
    variants: variants ?? undefined,
    isNew: row.isNew,
    onSale: row.onSale,
    active: row.active,
    archived: row.archived,
    saleStartAt: row.saleStartAt?.toISOString(),
    saleEndAt: row.saleEndAt?.toISOString(),
    type: row.type === 'sourcing_deal' ? 'sourcing_deal' : 'stock',
    previewFrom: row.previewFrom?.toISOString(),
    saleFrom: row.dealStartAt?.toISOString(),
    saleTo: row.dealEndAt?.toISOString(),
    maxOrders: row.maxOrders ?? undefined,
    likesCount: row.likesCount,
    isColorable: row.isColorable,
    materials: Array.isArray(row.materials)
      ? row.materials.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
      : undefined,
    sku: row.sku?.trim() || undefined,
  }
}

/** Összes aktív termék (a vásárlói oldalhoz). */
export async function getAllProductsFromDb(): Promise<Product[]> {
  if (!isDbConfigured()) return []
  const rows = await prisma.product.findMany({
    where: { active: true, archived: false },
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(dbProductToProduct)
}

/** Slug alapján egy termék. */
export async function getProductBySlugFromDb(slug: string): Promise<Product | null> {
  if (!isDbConfigured()) return null
  const candidates = productSlugLookupCandidates(slug)
  const row = await prisma.product.findFirst({
    where: { slug: { in: candidates }, active: true, archived: false },
  })
  return row ? dbProductToProduct(row) : null
}

/** ID alapján egy termék (aktív vagy inaktív is). */
export async function getProductByIdFromDb(id: string): Promise<Product | null> {
  if (!isDbConfigured()) return null
  const row = await prisma.product.findUnique({
    where: { id },
  })
  return row ? dbProductToProduct(row) : null
}

/** Több termék ID alapján – kedvencek listához, kedvelés sorrendben. */
export async function getProductsByIdsFromDb(ids: string[]): Promise<Product[]> {
  if (!isDbConfigured() || ids.length === 0) return []
  const rows = await prisma.product.findMany({
    where: { id: { in: ids } },
  })
  const byId = new Map(rows.map((row) => [row.id, dbProductToProduct(row)]))
  return ids.map((id) => byId.get(id)).filter((p): p is Product => p != null)
}

/** Beszerzés / időkorlátos ajánlatok kikapcsolva – üres lista. */
export async function getSourcingDealProductsFromDb(): Promise<Product[]> {
  return []
}

/** Stock típusú termékek (nem sourcing), pl. shop grid. */
export async function getStockProductsFromDb(): Promise<Product[]> {
  if (!isDbConfigured()) return []
  const rows = await prisma.product.findMany({
    where: { active: true, archived: false, type: 'stock' },
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(dbProductToProduct)
}

/** Hasonló termékek: ugyanaz a kategória, aktív, kizárva az aktuális. */
export async function getSimilarProductsFromDb(
  category: string,
  excludeProductId: string,
  limit = 4,
  excludeProductIds: string[] = []
): Promise<Product[]> {
  if (!isDbConfigured()) return []
  const blocked = Array.from(new Set([excludeProductId, ...excludeProductIds].filter(Boolean)))
  const rows = await prisma.product.findMany({
    where: {
      category,
      active: true,
      archived: false,
      id: { notIn: blocked },
    },
    orderBy: { updatedAt: 'desc' },
    take: limit,
  })
  return rows.map(dbProductToProduct)
}
