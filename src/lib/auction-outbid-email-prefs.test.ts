import { afterEach, describe, expect, it } from 'vitest'
import { maySendAuctionTransactionalEmail } from '@/lib/auction-email-eligibility'

/**
 * Kikapcsolt aukciós e-mail nem blokkolja a licitet – a küldés csak preferencia + eligibility.
 */
describe('auction outbid email vs bidding', () => {
  const prev = process.env.AUCTION_EMAIL_TEST_ONLY

  afterEach(() => {
    if (prev === undefined) delete process.env.AUCTION_EMAIL_TEST_ONLY
    else process.env.AUCTION_EMAIL_TEST_ONLY = prev
  })

  it('outbid mail skipped for non-test email in test-only mode (bid API unaffected)', () => {
    process.env.AUCTION_EMAIL_TEST_ONLY = '1'
    expect(maySendAuctionTransactionalEmail('buyer@gmail.com')).toBe(false)
    expect(maySendAuctionTransactionalEmail('e2e-bid@test.local')).toBe(true)
  })
})