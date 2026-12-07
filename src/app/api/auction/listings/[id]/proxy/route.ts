import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { setAuctionAutoBid } from '@/lib/auction-service'
import { blockAuctionActionWithoutTerms, blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'
import { auctionBidErrorBody } from '@/lib/auction-bid-user-message'

type Params = { params: { id: string } }

export async function PUT(request: Request, { params }: Params) {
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

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const maxAmountHuf = Number(body?.maxAmountHuf)
  if (!Number.isFinite(maxAmountHuf) || maxAmountHuf < 1) {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }

  let result
  try {
    result = await setAuctionAutoBid({
      listingId: params.id,
      userId,
      maxAmountHuf,
    })
  } catch (err) {
    console.error('setAuctionAutoBid', params.id, err)
    return NextResponse.json(auctionBidErrorBody('bid_storage_failed'), { status: 500 })
  }
  if (!result.ok) {
    return NextResponse.json(auctionBidErrorBody(result.code), { status: 409 })
  }
  return NextResponse.json(result)
}