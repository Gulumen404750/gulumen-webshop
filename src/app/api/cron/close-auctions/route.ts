import { NextResponse } from 'next/server'
import { assertCronAuthorized } from '@/lib/cron-auth'
import { closeExpiredAuctions } from '@/lib/auction-service'
import { closeExpiredAuctionReceipts } from '@/lib/auction-receipt-service'

async function runCloseAuctions() {
  const { closed } = await closeExpiredAuctions()
  const receipts = await closeExpiredAuctionReceipts()
  return NextResponse.json({ closed, receipts })
}

/** GET – Railway cron (CRON_SECRET Bearer). */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied
  return runCloseAuctions()
}

/** POST – kompatibilitás (Bearer CRON_SECRET, ha be van állítva). */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (secret) {
    const denied = assertCronAuthorized(request)
    if (denied) return denied
  }
  return runCloseAuctions()
}