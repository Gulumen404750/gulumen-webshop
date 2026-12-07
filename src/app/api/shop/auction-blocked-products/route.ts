import { NextResponse } from 'next/server'
import { findAuctionBlockedShopProductIds } from '@/lib/gamification/lucky-spin-auction-block'

/** Kosár / fizetés előnézet: mely webshop termék ID-k aukcióhoz kötöttek (Szerencsekerék tiltás). */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { productIds?: unknown } | null
  const raw = body?.productIds
  const productIds = Array.isArray(raw)
    ? raw.filter((id): id is string => typeof id === 'string' && id.length > 0)
    : []
  const blocked = await findAuctionBlockedShopProductIds(productIds)
  return NextResponse.json({ blockedProductIds: [...blocked] })
}