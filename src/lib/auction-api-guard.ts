import { NextResponse } from 'next/server'
import { isAuctionPublicEnabled } from '@/lib/feature-flags'

/** Nyilvános írás / licit / feltöltés – élesben csak AUCTION_PUBLIC_ENABLED=true mellett. */
export function blockAuctionWritesWhenClosed(): NextResponse | null {
  if (isAuctionPublicEnabled()) return null
  return NextResponse.json(
    { error: 'auction_not_public', message: 'Az aukciós piactér hamarosan indul.' },
    { status: 503 }
  )
}