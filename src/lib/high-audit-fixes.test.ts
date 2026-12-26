import { describe, expect, it } from 'vitest'
import { placeBidOnListing, type AuctionEngineListing } from '@/lib/auction-bidding-engine'
import { marketingSendAllowed, hashMarketingConfirmToken } from '@/lib/marketing-consent'
import { bindIdempotencyOwner, scopedIdempotencyKey } from '@/lib/idempotency'
import { signCheckoutOrderToken, verifyCheckoutOrderToken } from '@/lib/checkout-order-token'
import { isAllowedVisionHost } from '@/lib/vision-image-urls'
import { getConfiguredHufPerEur } from '@/lib/euro-rate'

function listing(over: Partial<AuctionEngineListing> = {}): AuctionEngineListing {
  return {
    id: 'L1',
    sellerUserId: 'seller',
    startPriceHuf: 1000,
    currentPriceHuf: 2100,
    bidIncrementHuf: 100,
    reservePriceHuf: null,
    status: 'active',
    endsAt: new Date(Date.now() + 60 * 60 * 1000),
    bidCount: 2,
    highBidderUserId: 'leader',
    ...over,
  }
}

describe('high audit fixes', () => {
  it('MA-4: stale incumbent auto-bid cannot drop the current price', () => {
    const r = placeBidOnListing({
      listing: listing(),
      bidderUserId: 'challenger',
      bidAmountHuf: 2200,
      autoBids: [{ userId: 'leader', maxAmountHuf: 1100 }],
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.listing.currentPriceHuf).toBeGreaterThanOrEqual(2100)
  })

  it('MA-7: admin/backfill consent is not sendable marketing', () => {
    expect(
      marketingSendAllowed({
        optedIn: true,
        confirmed: true,
        source: 'admin',
        optedOutAt: null,
      })
    ).toBe(false)
    expect(
      marketingSendAllowed({
        optedIn: true,
        confirmed: true,
        source: 'newsletter',
        optedOutAt: null,
      })
    ).toBe(true)
    expect(
      marketingSendAllowed({
        optedIn: false,
        confirmed: false,
        source: 'unsubscribe',
        optedOutAt: new Date(),
      })
    ).toBe(false)
  })

  it('MA-6: confirm tokens are hashed, not stored raw', () => {
    expect(hashMarketingConfirmToken('abc')).toHaveLength(64)
    expect(hashMarketingConfirmToken('abc')).not.toBe('abc')
  })

  it('H-07: idempotency keys are scoped to the owner', () => {
    const a = scopedIdempotencyKey('same-key', bindIdempotencyOwner({ userId: 'u1' }))
    const b = scopedIdempotencyKey('same-key', bindIdempotencyOwner({ userId: 'u2' }))
    expect(a).not.toBe(b)
  })

  it('H-11: checkout order tokens bind to a single order id', () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-for-checkout-token-32b'
    const token = signCheckoutOrderToken('ord_1')
    expect(token).toBeTruthy()
    expect(verifyCheckoutOrderToken(token!, 'ord_1')).toBe(true)
    expect(verifyCheckoutOrderToken(token!, 'ord_2')).toBe(false)
  })

  it('H-02: vision fetch allowlist rejects private and unknown hosts', () => {
    expect(isAllowedVisionHost('gulumen.b-cdn.net')).toBe(true)
    expect(isAllowedVisionHost('127.0.0.1')).toBe(false)
    expect(isAllowedVisionHost('evil.example')).toBe(false)
  })

  it('MA-11: checkout charge rate comes from the configured server FX', () => {
    expect(getConfiguredHufPerEur()).toBeGreaterThan(0)
  })
})
