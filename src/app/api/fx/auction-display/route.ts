import { NextResponse } from 'next/server'
import { loadAuctionFxRatesRemote } from '@/lib/auction-fx-rates'

export async function GET() {
  const rates = await loadAuctionFxRatesRemote()
  return NextResponse.json(rates, {
    headers: {
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
    },
  })
}