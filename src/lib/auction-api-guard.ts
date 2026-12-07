import { NextResponse } from 'next/server'
import { auctionExperienceOpenForRequest } from '@/lib/auction-access'
import { userHasAcceptedAuctionTerms } from '@/lib/auction-terms'
import { auctionActionErrorBody } from '@/lib/auction-action-errors'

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

/** Licit / hirdetés / aukciós vásárlás – elfogadott aukciós feltételek nélkül tiltva. */
export async function blockAuctionActionWithoutTerms(
  userId: string
): Promise<NextResponse | null> {
  if (await userHasAcceptedAuctionTerms(userId)) return null
  return NextResponse.json(auctionActionErrorBody('auction_terms_required'), { status: 403 })
}