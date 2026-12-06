import { NextResponse } from 'next/server'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'
import {
  baselineWindow,
  buildSaleResultsReport,
  saleWindowBounds,
  type SaleOrderRow,
  type SaleProductConfig,
  type SaleResultsPhase,
} from '@/lib/admin-sale-results'

function parsePhase(raw: string | null): SaleResultsPhase | null {
  if (raw === 'running' || raw === 'closed') return raw
  return null
}

export async function GET(request: Request) {
  const gate = await requireAdminPermission('products:read')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  const { searchParams } = new URL(request.url)
  const phase = parsePhase(searchParams.get('phase'))
  if (!phase) {
    return NextResponse.json(
      { error: 'Érvénytelen phase paraméter (running | closed).' },
      { status: 400 }
    )
  }

  const now = new Date()
  const rows = await prisma.product.findMany({
    where: {
      onSale: true,
      discountPriceHuf: { not: null },
      type: { not: 'sourcing_deal' },
    },
    select: {
      id: true,
      name: true,
      sku: true,
      priceHuf: true,
      discountPriceHuf: true,
      onSale: true,
      saleStartAt: true,
      saleEndAt: true,
      type: true,
    },
    take: 500,
  })

  const products: SaleProductConfig[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    sku: r.sku,
    priceHuf: r.priceHuf,
    discountPriceHuf: r.discountPriceHuf,
    onSale: r.onSale,
    saleStartAt: r.saleStartAt,
    saleEndAt: r.saleEndAt,
    type: r.type,
  }))

  let rangeStart: Date | null = null
  let rangeEnd: Date | null = null
  for (const p of products) {
    const w = saleWindowBounds(p, now)
    if (!w) continue
    const base = baselineWindow(w.start, w.end)
    const candidates = [base.start, w.end]
    for (const d of candidates) {
      if (!rangeStart || d.getTime() < rangeStart.getTime()) rangeStart = d
      if (!rangeEnd || d.getTime() > rangeEnd.getTime()) rangeEnd = d
    }
  }

  let orders: SaleOrderRow[] = []
  if (rangeStart && rangeEnd) {
    const orderRows = await prisma.order.findMany({
      where: {
        status: { in: ['paid', 'sourcing_pending', 'fulfilled'] },
        createdAt: { gte: rangeStart, lt: rangeEnd },
      },
      select: {
        id: true,
        status: true,
        customerEmail: true,
        createdAt: true,
        refundedAmount: true,
        refundStatus: true,
        items: {
          select: { productId: true, qty: true, priceHuf: true },
        },
      },
      take: 10_000,
      orderBy: { createdAt: 'desc' },
    })
    orders = orderRows.map((o) => ({
      id: o.id,
      status: o.status,
      customerEmail: o.customerEmail,
      createdAt: o.createdAt,
      refundedAmount: o.refundedAmount,
      refundStatus: o.refundStatus,
      items: o.items,
    }))
  }

  const report = buildSaleResultsReport(products, orders, phase, now)
  return NextResponse.json({
    generatedAt: now.toISOString(),
    orderRowsLoaded: orders.length,
    ...report,
  })
}