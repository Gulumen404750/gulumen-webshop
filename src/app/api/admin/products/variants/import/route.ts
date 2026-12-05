import { NextResponse } from 'next/server'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'
import { parseVariantsCsv } from '@/lib/shop-variants-csv'
import { normalizeProductSku, isValidProductSku } from '@/lib/product-sku'

export async function POST(request: Request) {
  if (!(await requireAdminPermission('products:write'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const text = await request.text()
  const { rows, errors } = parseVariantsCsv(text)
  if (rows.length === 0) {
    return NextResponse.json({ error: 'empty', parseErrors: errors }, { status: 400 })
  }

  let upserted = 0
  for (const row of rows) {
    const sku = normalizeProductSku(row.sku)
    if (!sku || !isValidProductSku(sku)) {
      errors.push(`Érvénytelen SKU: ${row.sku}`)
      continue
    }
    const product = await prisma.product.findUnique({ where: { id: row.productId }, select: { id: true } })
    if (!product) {
      errors.push(`Ismeretlen productId: ${row.productId}`)
      continue
    }
    await prisma.shopProductVariant.upsert({
      where: { sku },
      create: {
        productId: row.productId,
        sku,
        size: row.size,
        label: row.label,
        stock: row.stock,
        purchaseCostHuf: row.purchaseCostHuf,
        priceHuf: row.priceHuf,
        priceEur: row.priceEur,
        active: row.active,
      },
      update: {
        productId: row.productId,
        size: row.size,
        label: row.label,
        stock: row.stock,
        purchaseCostHuf: row.purchaseCostHuf,
        priceHuf: row.priceHuf,
        priceEur: row.priceEur,
        active: row.active,
      },
    })
    upserted += 1
  }

  return NextResponse.json({ upserted, parseErrors: errors })
}