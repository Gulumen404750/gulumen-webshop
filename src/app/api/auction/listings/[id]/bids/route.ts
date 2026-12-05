import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { placeAuctionBid } from '@/lib/auction-service'
import { blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'

type Params = { params: { id: string } }

export async function POST(request: Request, { params }: Params) {
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const data = body as Record<string, unknown>
  const amountHuf = Number(data.amountHuf)
  if (!Number.isFinite(amountHuf)) {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }
  const idempotencyKey =
    request.headers.get('Idempotency-Key') ??
    (data.idempotencyKey != null ? String(data.idempotencyKey) : undefined)

  const result = await placeAuctionBid({
    listingId: params.id,
    bidderUserId: userId,
    amountHuf,
    idempotencyKey,
  })
  if (!result.ok) return NextResponse.json({ code: result.code }, { status: 409 })
  return NextResponse.json(result)
}