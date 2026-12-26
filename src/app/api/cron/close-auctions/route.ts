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

/** POST – ugyanaz a CRON_SECRET, mint a GET-en. */
export async function POST(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied
  return runCloseAuctions()
}