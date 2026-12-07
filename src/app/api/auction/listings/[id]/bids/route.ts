import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { placeAuctionBid } from '@/lib/auction-service'
import { blockAuctionActionWithoutTerms, blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'
import { auctionBidErrorBody } from '@/lib/auction-bid-user-message'

type Params = { params: { id: string } }

export async function POST(request: Request, { params }: Params) {
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) {
    return NextResponse.json(auctionBidErrorBody('unauthorized'), { status: 401 })
  }
  const userId = await resolveSessionUserId(session)
  if (!userId) {
    return NextResponse.json(auctionBidErrorBody('session_user_missing'), { status: 401 })
  }
  const termsBlock = await blockAuctionActionWithoutTerms(userId)
  if (termsBlock) return termsBlock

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

  let result
  try {
    result = await placeAuctionBid({
      listingId: params.id,
      bidderUserId: userId,
      amountHuf,
      idempotencyKey,
    })
  } catch (err) {
    console.error('placeAuctionBid', params.id, err)
    return NextResponse.json(auctionBidErrorBody('bid_storage_failed'), { status: 500 })
  }
  if (!result.ok) {
    return NextResponse.json(auctionBidErrorBody(result.code), { status: 409 })
  }
  return NextResponse.json(result)
}