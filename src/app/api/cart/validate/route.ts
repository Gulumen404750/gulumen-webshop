import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getProductsByIdsAsync } from '@/lib/data'
import { unavailableCartProductIds } from '@/lib/cart-availability'
import { rateLimit } from '@/lib/rate-limit'

const schema = z.object({ productIds: z.array(z.string().min(1).max(200)).min(1).max(500) })
const headers = { 'Cache-Control': 'no-store' }

/** Confirm missing / inactive IDs from the current database, not cached storefront data. */
export async function POST(request: Request) {
  const limit = await rateLimit(request)
  if (!limit.ok) return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers })
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid body' }, { status: 400, headers })
  try {
    const products = await getProductsByIdsAsync(parsed.data.productIds)
    return NextResponse.json({ unavailableProductIds: unavailableCartProductIds(parsed.data.productIds, products) }, { headers })
  } catch {
    // Never turn a temporary DB/network failure into permanent cart deletion.
    return NextResponse.json({ error: 'Product database unavailable' }, { status: 503, headers })
  }
}
