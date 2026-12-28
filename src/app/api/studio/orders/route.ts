import { NextResponse } from 'next/server'
import { logger } from '@/lib/logger'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { snapshotOrderItemSkusFromProducts } from '@/lib/production-dispatch'
import { secureCompare } from '@/lib/secure-compare'
import { buildStudioLines } from '@/lib/studio-feed'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const MIN_TOKEN_LENGTH = 32
const MAX_ORDERS = 500
/** Lezárt / lemondott rendelések ennyi ideig mennek ki printable:false jelzéssel. */
const CLOSED_DAYS = 60

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' }

const ORDER_SELECT = {
  id: true,
  status: true,
  createdAt: true,
  paidAt: true,
  refundStatus: true,
  cancelRequestedAt: true,
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      productId: true,
      qty: true,
      fulfillmentType: true,
      name: true,
      sku: true,
      parameters: true,
    },
  },
} as const

/**
 * GET /api/studio/orders – kifizetett rendelések gyártási adatai a helyi GulumenStudiónak.
 * Auth: Authorization: Bearer <STUDIO_PULL_TOKEN>. Csak olvas; admin jogot nem ad.
 * Szándékosan nincs teljességi jelzés: hiányzó tétel miatt a Stúdió semmit nem von vissza,
 * a lemondást a printable:false jelzi.
 */
export async function GET(request: Request) {
  const token = process.env.STUDIO_PULL_TOKEN?.trim()
  if (!token || token.length < MIN_TOKEN_LENGTH) {
    return NextResponse.json({ error: 'Not configured' }, { status: 503, headers: NO_STORE })
  }
  const auth = request.headers.get('authorization')?.trim()
  if (!auth || !secureCompare(auth, `Bearer ${token}`)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: NO_STORE })
  }
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503, headers: NO_STORE })
  }

  try {
    const closedSince = new Date(Date.now() - CLOSED_DAYS * 24 * 60 * 60 * 1000)
    const [open, closed] = await Promise.all([
      prisma.order.findMany({
        where: { status: 'paid', paidAt: { not: null } },
        orderBy: [{ paidAt: 'asc' }, { id: 'asc' }],
        take: MAX_ORDERS,
        select: ORDER_SELECT,
      }),
      prisma.order.findMany({
        where: { status: { not: 'paid' }, paidAt: { gte: closedSince } },
        orderBy: [{ paidAt: 'desc' }, { id: 'asc' }],
        take: MAX_ORDERS,
        select: ORDER_SELECT,
      }),
    ])
    if (open.length === MAX_ORDERS) {
      logger.warn({ limit: MAX_ORDERS }, 'studio order feed reached its limit')
    }
    const orders = [...open, ...closed]
    const skus = await snapshotOrderItemSkusFromProducts(orders.flatMap((o) => o.items))
    const defaultColor = process.env.STUDIO_DEFAULT_COLOR?.trim() ?? ''
    return NextResponse.json(
      { lines: buildStudioLines(orders, skus, defaultColor) },
      { headers: NO_STORE }
    )
  } catch (err) {
    logger.error({ err }, 'studio order feed failed')
    return NextResponse.json({ error: 'Internal error' }, { status: 500, headers: NO_STORE })
  }
}
