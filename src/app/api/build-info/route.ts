import { NextResponse } from 'next/server'
import { isBunnyUploadConfigured } from '@/lib/cdn'
import { readEnv } from '@/lib/bootstrap-auth-env'
import { isAuctionMessagingCryptoVerified } from '@/lib/auction-messaging-crypto'
import { isAuctionE2eMessagingLive } from '@/lib/auction-messaging-feature'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** GET /api/build-info – deploy verzió (Railway git env). */
export async function GET() {
  const envFlag = readEnv('AUCTION_E2E_MESSAGING') === '1'
  const cryptoOk = await isAuctionMessagingCryptoVerified()
  return NextResponse.json({
    commit:
      process.env.RAILWAY_GIT_COMMIT_SHA ??
      process.env.VERCEL_GIT_COMMIT_SHA ??
      process.env.GITHUB_SHA ??
      null,
    bunnyStorageConfigured: isBunnyUploadConfigured(),
    auctionMessaging: {
      envFlag,
      cryptoOk,
      live: envFlag && cryptoOk && (await isAuctionE2eMessagingLive()),
    },
    ts: Date.now(),
  })
}