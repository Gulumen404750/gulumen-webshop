import { NextResponse } from 'next/server'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'
import { buildVariantsCsv } from '@/lib/shop-variants-csv'

export async function GET() {
  if (!(await requireAdminPermission('products:read'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  if (!isDbConfigured()) {
    return new NextResponse(buildVariantsCsv([]), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="shop-variants.csv"',
      },
    })
  }

  const variants = await prisma.shopProductVariant.findMany({ orderBy: [{ productId: 'asc' }, { sku: 'asc' }] })
  const csv = buildVariantsCsv(
    variants.map((v) => ({
      productId: v.productId,
      sku: v.sku,
      size: v.size,
      label: v.label,
      stock: v.stock,
      purchaseCostHuf: v.purchaseCostHuf,
      priceHuf: v.priceHuf,
      priceEur: v.priceEur,
      active: v.active,
    }))
  )
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="shop-variants.csv"',
    },
  })
}