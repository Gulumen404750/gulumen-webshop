import { NextResponse } from 'next/server'
import { getAuctionListingLive } from '@/lib/auction-service'

type Params = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Params) {
  const { id } = await params
  const live = await getAuctionListingLive(id, request)
  if (!live) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 })
  }
  return NextResponse.json(live, {
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}