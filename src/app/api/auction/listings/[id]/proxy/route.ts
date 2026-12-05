import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { setAuctionAutoBid } from '@/lib/auction-service'
import { blockAuctionWritesWhenClosed } from '@/lib/auction-api-guard'

type Params = { params: { id: string } }

export async function PUT(request: Request, { params }: Params) {
  const closed = await blockAuctionWritesWhenClosed(request)
  if (closed) return closed
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const maxAmountHuf = Number(body?.maxAmountHuf)
  if (!Number.isFinite(maxAmountHuf) || maxAmountHuf < 1) {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }

  const result = await setAuctionAutoBid({
    listingId: params.id,
    userId,
    maxAmountHuf,
  })
  if (!result.ok) return NextResponse.json({ code: result.code }, { status: 409 })
  return NextResponse.json(result)
}