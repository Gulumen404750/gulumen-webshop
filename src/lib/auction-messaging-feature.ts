import { readEnv } from '@/lib/bootstrap-auth-env'
import { isAuctionMessagingCryptoVerified } from '@/lib/auction-messaging-crypto'

/** Éles E2E üzenetküldés csak ellenőrzött kriptóval és explicit env kapcsolóval. */
export async function isAuctionE2eMessagingLive(): Promise<boolean> {
  if (readEnv('AUCTION_E2E_MESSAGING') !== '1') return false
  return isAuctionMessagingCryptoVerified()
}