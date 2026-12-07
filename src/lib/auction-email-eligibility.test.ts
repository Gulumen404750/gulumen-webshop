import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import {
  isRegisteredVerifiedEmailUser,
  maySendAuctionTransactionalEmail,
} from '@/lib/auction-email-eligibility'

describe('auction email eligibility', () => {
  it('requires verified timestamp', () => {
    expect(
      isRegisteredVerifiedEmailUser({
        email: 'a@b.hu',
        emailVerifiedAt: new Date(),
      })
    ).toBe(true)
    expect(
      isRegisteredVerifiedEmailUser({
        email: 'a@b.hu',
        emailVerifiedAt: null,
      })
    ).toBe(false)
  })

  const prev = process.env.AUCTION_EMAIL_TEST_ONLY
  afterEach(() => {
    if (prev === undefined) delete process.env.AUCTION_EMAIL_TEST_ONLY
    else process.env.AUCTION_EMAIL_TEST_ONLY = prev
  })

  it('test-only mode restricts recipients', () => {
    process.env.AUCTION_EMAIL_TEST_ONLY = '1'
    expect(maySendAuctionTransactionalEmail('e2e-bid@test.local')).toBe(true)
    expect(maySendAuctionTransactionalEmail('user@gmail.com')).toBe(false)
  })
})