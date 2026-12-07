import { describe, expect, it } from 'vitest'
import { verifyAuctionMessagingCryptoSelfTest } from '@/lib/auction-messaging-crypto'

describe('auction messaging crypto', () => {
  it('passes ECDH + AES-GCM self test', async () => {
    expect(await verifyAuctionMessagingCryptoSelfTest()).toBe(true)
  })
})