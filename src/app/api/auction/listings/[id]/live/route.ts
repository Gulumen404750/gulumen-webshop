import { NextResponse } from 'next/server'
import { getAuctionListingLive } from '@/lib/auction-service'

type Params = { params: { id: string } }

export async function GET(request: Request, { params }: Params) {
  const live = await getAuctionListingLive(params.id, request)
  if (!live) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 })
  }
  return NextResponse.json(live, {
    headers: {
      'Cache-Control': 'no-store',
    },
  })
}