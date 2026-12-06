import { NextResponse } from 'next/server'
import { auctionExperienceOpenForRequest } from '@/lib/auction-access'

/** Nyilvános írás / licit / feltöltés – nyilvános flag vagy tulajdonosi előnézet mellett engedett. */
export async function blockAuctionWritesWhenClosed(
  request?: Request
): Promise<NextResponse | null> {
  if (await auctionExperienceOpenForRequest(request)) return null
  return NextResponse.json(
    {
      code: 'auction_not_public',
      error: 'auction_not_public',
      message: 'Az aukciós piactér jelenleg nem fogad licitet (előnézeti mód).',
    },
    { status: 503 }
  )
}