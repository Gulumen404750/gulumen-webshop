import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { purchaseFixedPriceListing } from '@/lib/auction-service'
import { blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'

type Params = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Params) {
  const { id } = await params
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const idempotencyKey =
    request.headers.get('Idempotency-Key') ??
    crypto.randomUUID()

  const result = await purchaseFixedPriceListing({
    listingId: id,
    buyerUserId: userId,
    idempotencyKey,
  })
  if (!result.ok) {
    return NextResponse.json({ code: result.code }, { status: 409 })
  }
  return NextResponse.json(result)
}