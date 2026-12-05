import { NextResponse } from 'next/server'
import { isAuctionPublicBetaEnabled, isAuctionBetaMode } from '@/lib/auction-beta'

export async function GET() {
  return NextResponse.json({
    beta: isAuctionPublicBetaEnabled(),
    betaMode: isAuctionBetaMode(),
    simulatedPaymentsOnly: isAuctionBetaMode(),
  })
}