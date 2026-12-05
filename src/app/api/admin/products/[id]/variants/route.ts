import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'
import { isValidProductSku, normalizeProductSku } from '@/lib/product-sku'
import { computeVariantProfit } from '@/lib/shop-product-variants'

const createSchema = z.object({
  sku: z.string().min(1),
  size: z.string().optional().nullable(),
  label: z.string().optional().nullable(),
  stock: z.number().int().min(0).default(0),
  purchaseCostHuf: z.number().int().min(0).optional().nullable(),
  priceHuf: z.number().int().min(0).optional().nullable(),
  priceEur: z.number().int().min(0).optional().nullable(),
  active: z.boolean().optional(),
})

type Params = { params: { id: string } }

export async function GET(_request: Request, { params }: Params) {
  if (!(await requireAdminPermission('products:read'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  if (!isDbConfigured()) return NextResponse.json({ variants: [] })
  const variants = await prisma.shopProductVariant.findMany({
    where: { productId: params.id },
    orderBy: { size: 'asc' },
  })
  const enriched = variants.map((v) => ({
    ...v,
    profit:
      v.priceHuf != null && v.purchaseCostHuf != null
        ? computeVariantProfit(v.priceHuf, v.purchaseCostHuf)
        : null,
  }))
  return NextResponse.json({ variants: enriched })
}

export async function POST(request: Request, { params }: Params) {
  if (!(await requireAdminPermission('products:write'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const body = await request.json().catch(() => null)
  const parsed = createSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const sku = normalizeProductSku(parsed.data.sku)
  if (!sku || !isValidProductSku(sku)) return NextResponse.json({ error: 'invalid_sku' }, { status: 400 })

  const product = await prisma.product.findUnique({ where: { id: params.id }, select: { id: true } })
  if (!product) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const variant = await prisma.shopProductVariant.create({
    data: {
      productId: params.id,
      sku,
      size: parsed.data.size ?? null,
      label: parsed.data.label ?? null,
      stock: parsed.data.stock,
      purchaseCostHuf: parsed.data.purchaseCostHuf ?? null,
      priceHuf: parsed.data.priceHuf ?? null,
      priceEur: parsed.data.priceEur ?? null,
      active: parsed.data.active ?? true,
    },
  })
  return NextResponse.json({ variant }, { status: 201 })
}