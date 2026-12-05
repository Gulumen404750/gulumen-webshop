import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import {
  createShipmentBundleFromOrders,
  listBuyerShipmentBundles,
} from '@/lib/auction-shipment-bundle'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const bundles = await listBuyerShipmentBundles(userId)
  return NextResponse.json({ bundles })
}

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const body = (await request.json()) as { auctionOrderIds?: string[] }
  const ids = body.auctionOrderIds ?? []
  const result = await createShipmentBundleFromOrders({ buyerUserId: userId, auctionOrderIds: ids })
  if (!result.ok) {
    return NextResponse.json({ error: result.code }, { status: 400 })
  }
  return NextResponse.json({ bundle: result.bundle })
}