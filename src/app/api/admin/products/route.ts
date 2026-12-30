import { NextResponse } from 'next/server'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { requireAdminPermission } from '@/lib/admin-auth'
import { slugifyProduct } from '@/lib/slug'
import {
  sanitizeColorImages,
  sanitizeProductImageFields,
} from '@/lib/product-images'
import { ingestProductImages } from '@/lib/ingest-product-images'
import { RemoteImageIngestError } from '@/lib/ingest-remote-image'
import { revalidateShopProducts } from '@/lib/revalidate-shop'
import { logAdminAction } from '@/lib/admin-audit'
import { z } from 'zod'
import { isValidProductSku, normalizeProductSku, skuZodMessage } from '@/lib/product-sku'
import { allocateNextProductSku, isSkuUniqueConstraintError } from '@/lib/product-sku-db'
import { resolveProductMaterials } from '@/lib/filamentMaterials'
import { sanitizeMediaUrl } from '@/lib/sanitize-media-url'
import { isValidProductModelUrlOrEmpty } from '@/lib/admin-model-url'

async function uniqueProductSlug(base: string): Promise<string> {
  const root = slugifyProduct(base)
  let candidate = root
  let n = 2
  while (await prisma.product.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${root}-${n}`
    n += 1
  }
  return candidate
}

/**
 * GET /api/admin/products
 * Query: search, category, active, type, lowStock. List products for admin.
 */
export async function GET(request: Request) {
  const gate = await requireAdminPermission('products:read')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database not configured' }, { status: 503 })

  const { searchParams } = new URL(request.url)
  const search = searchParams.get('search')?.trim() || ''
  const category = searchParams.get('category')?.trim() || ''
  const activeStr = searchParams.get('active')
  const status = searchParams.get('status')?.trim() || ''
  const type = searchParams.get('type')?.trim() || ''
  const lowStock =
    searchParams.get('lowStock') === '1' || searchParams.get('lowStock') === 'true'
  const sort = searchParams.get('sort')?.trim() || ''

  const where: Record<string, unknown> = {}
  if (lowStock) {
    where.stock = { lt: 3 }
    where.active = true
  } else if (status === 'active') {
    where.active = true
    where.archived = false
  } else if (status === 'inactive') {
    where.active = false
    where.archived = false
  } else if (status === 'archived') {
    where.archived = true
  } else if (status === 'onsale') {
    where.onSale = true
    where.discountPriceHuf = { not: null }
  } else if (activeStr === 'true') {
    where.active = true
  } else if (activeStr === 'false') {
    where.active = false
  }
  if (category) where.category = category
  if (type) where.type = type
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { slug: { contains: search, mode: 'insensitive' } },
      { nameEn: { contains: search, mode: 'insensitive' } },
      { sku: { contains: search, mode: 'insensitive' } },
    ]
  }

  const orderBy =
    sort === 'popular' || sort === 'views'
      ? [{ viewsCount: 'desc' as const }, { updatedAt: 'desc' as const }]
      : [{ updatedAt: 'desc' as const }]

  const products = await prisma.product.findMany({
    where,
    orderBy,
    take: 200,
  })

  return NextResponse.json({ products })
}

const createProductSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  nameEn: z.string().optional(),
  nameDe: z.string().optional(),
  nameRo: z.string().optional(),
  description_hu: z.string().optional(),
  description_en: z.string().optional(),
  description_de: z.string().optional(),
  description_ro: z.string().optional(),
  aiKnowledgeBase: z.string().max(20000).optional().nullable(),
  condition: z.string().optional(),
  category: z.string().min(1),
  image: z.string().optional(),
  images: z.array(z.string()).optional(),
  images360: z.array(z.string()).optional(),
  colorImages: z
    .union([
      z.record(z.string(), z.array(z.string())),
      z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          hex: z.string(),
          images: z.array(z.string()),
          nameEn: z.string().optional(),
          nameDe: z.string().optional(),
          nameRo: z.string().optional(),
          isBase: z.boolean().optional(),
        })
      ),
    ])
    .optional()
    .nullable(),
  modelUrl: z.string().refine(isValidProductModelUrlOrEmpty, 'Érvénytelen modellhivatkozás. HTTPS-es GLB/glTF URL szükséges.').optional(),
  priceHuf: z.number().int().min(0),
  priceEur: z.number().int().min(0),
  discountPriceHuf: z.number().int().min(0).optional().nullable(),
  discountPriceEur: z.number().int().min(0).optional().nullable(),
  /** -1 = végtelen készlet; 0 = elfogyott; >0 = darabszám */
  stock: z.number().int().min(-1).optional().nullable(),
  variants: z.unknown().optional(),
  isNew: z.boolean().optional(),
  onSale: z.boolean().optional(),
  saleStartAt: z.string().datetime().optional().nullable(),
  saleEndAt: z.string().datetime().optional().nullable(),
  active: z.boolean().optional(),
  archived: z.boolean().optional(),
  isColorable: z.boolean().optional(),
  type: z.enum(['stock', 'sourcing_deal']).optional(),
  sourcingEnabled: z.boolean().optional(),
  dealStartAt: z.string().datetime().optional().nullable(),
  dealEndAt: z.string().datetime().optional().nullable(),
  previewFrom: z.string().datetime().optional().nullable(),
  maxOrders: z.number().int().min(0).optional().nullable(),
  sortOrder: z.number().int().optional().nullable(),
  sku: z.string().max(50).optional().nullable(),
  materials: z.array(z.string()).optional(),
})

/**
 * POST /api/admin/products – új termék
 */
export async function POST(request: Request) {
  const gate = await requireAdminPermission('products:write')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) return NextResponse.json({ error: 'Database not configured' }, { status: 503 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = createProductSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 400 })
  }

  const d = parsed.data
  const slug = await uniqueProductSlug(d.slug || d.name)

  const normalizedSku = d.sku != null ? normalizeProductSku(d.sku) : null
  if (normalizedSku && !isValidProductSku(normalizedSku)) {
    return NextResponse.json({ error: skuZodMessage() }, { status: 400 })
  }

  const images = sanitizeProductImageFields({
    image: d.image,
    images: d.images,
    images360: d.images360,
  })
  const sanitizedColor =
    d.colorImages === null
      ? null
      : d.colorImages !== undefined
        ? sanitizeColorImages(d.colorImages)
        : undefined

  let ingested
  try {
    ingested = await ingestProductImages({
      slug,
      image: images.image,
      images: images.images,
      images360: images.images360,
      colorImages: sanitizedColor,
    })
  } catch (err) {
    if (err instanceof RemoteImageIngestError) {
      await logAdminAction({
        action: 'product_create',
        success: false,
        request,
        details: { reason: 'image_ingest', code: err.code, sourceUrl: err.sourceUrl },
      })
      return NextResponse.json({ error: err.message }, { status: 400 })
    }
    throw err
  }

  const colorImages =
    sanitizedColor === null
      ? Prisma.JsonNull
      : ingested.colorImages !== undefined
        ? (ingested.colorImages as Prisma.InputJsonValue)
        : undefined

  const autoSku = !normalizedSku
  let sku = normalizedSku ?? (await allocateNextProductSku())

  const createData = {
    slug,
    name: d.name,
    nameEn: d.nameEn ?? null,
    nameDe: d.nameDe ?? null,
    nameRo: d.nameRo ?? null,
    description_hu: d.description_hu ?? '',
    description_en: d.description_en ?? '',
    description_de: d.description_de ?? '',
    description_ro: d.description_ro ?? '',
    aiKnowledgeBase: d.aiKnowledgeBase?.trim() ? d.aiKnowledgeBase.trim() : null,
    condition: d.condition ?? 'Új',
    category: d.category,
    image: ingested.image ?? images.image,
    images: ingested.images ?? images.images,
    images360: ingested.images360 ?? images.images360,
    colorImages,
    modelUrl: d.modelUrl != null ? sanitizeMediaUrl(d.modelUrl, 'persist') : null,
    priceHuf: d.priceHuf,
    priceEur: d.priceEur,
    discountPriceHuf: d.discountPriceHuf ?? null,
    discountPriceEur: d.discountPriceEur ?? null,
    stock: d.stock ?? -1,
    variants: d.variants === null ? Prisma.JsonNull : (d.variants ?? undefined),
    isNew: d.isNew ?? false,
    onSale: d.onSale ?? false,
    saleStartAt: d.saleStartAt ? new Date(d.saleStartAt) : null,
    saleEndAt: d.saleEndAt ? new Date(d.saleEndAt) : null,
    active: d.active ?? true,
    archived: d.archived ?? false,
    isColorable: d.isColorable ?? false,
    type: d.type ?? 'stock',
    sourcingEnabled: d.sourcingEnabled ?? false,
    dealStartAt: d.dealStartAt ? new Date(d.dealStartAt) : null,
    dealEndAt: d.dealEndAt ? new Date(d.dealEndAt) : null,
    previewFrom: d.previewFrom ? new Date(d.previewFrom) : null,
    maxOrders: d.maxOrders ?? null,
    sortOrder: d.sortOrder ?? null,
    materials: resolveProductMaterials(d.materials, {
      requireAtLeastOne: (d.category || '').startsWith('3d-'),
    }),
  }

  let product
  try {
    product = await prisma.product.create({ data: { ...createData, sku } })
  } catch (err) {
    if (isSkuUniqueConstraintError(err) && autoSku) {
      sku = await allocateNextProductSku()
      product = await prisma.product.create({ data: { ...createData, sku } })
    } else if (isSkuUniqueConstraintError(err)) {
      return NextResponse.json({ error: 'Ez a SKU / termékkód már foglalt.' }, { status: 409 })
    } else {
      throw err
    }
  }

  revalidateShopProducts(product.slug)
  await logAdminAction({
    action: 'product_create',
    success: true,
    request,
    details: {
      id: product.id,
      slug: product.slug,
      name: product.name,
      sku: product.sku,
      ingestedImages: ingested.ingestedCount,
    },
  })
  return NextResponse.json({ product })
}
