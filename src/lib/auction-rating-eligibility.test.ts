import { describe, expect, it } from 'vitest'
import {
  canConfirmAuctionReceipt,
  evaluateAuctionRatingEligibility,
} from '@/lib/auction-rating-eligibility'

const baseOrder = {
  status: 'paid',
  buyerConfirmedReceiptAt: new Date('2026-01-02'),
  buyerUserId: 'buyer-1',
  sellerRating: null as { id: string } | null,
  listing: { seller: { userId: 'seller-1' } },
}

describe('auction rating eligibility', () => {
  it('blocks before receipt', () => {
    const r = evaluateAuctionRatingEligibility(
      { ...baseOrder, buyerConfirmedReceiptAt: null },
      'buyer-1'
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('receipt_not_confirmed')
  })

  it('blocks duplicate rating', () => {
    const r = evaluateAuctionRatingEligibility(
      { ...baseOrder, sellerRating: { id: 'r1' } },
      'buyer-1'
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('already_rated')
  })

  it('blocks non-buyer', () => {
    const r = evaluateAuctionRatingEligibility(baseOrder, 'other-user')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.code).toBe('not_buyer')
  })

  it('allows buyer after paid receipt', () => {
    expect(evaluateAuctionRatingEligibility(baseOrder, 'buyer-1').ok).toBe(true)
  })

  it('allows a rating after verified delivery even before the buyer accepts', () => {
    const r = evaluateAuctionRatingEligibility(
      { ...baseOrder, buyerConfirmedReceiptAt: null, deliveredAt: new Date('2026-12-02') },
      'buyer-1'
    )
    expect(r.ok).toBe(true)
  })

  it('confirm receipt only after verified delivery', () => {
    expect(
      canConfirmAuctionReceipt(
        {
          status: 'paid',
          buyerUserId: 'buyer-1',
          deliveredAt: new Date('2026-12-02'),
          receiptDecision: null,
          buyerConfirmedReceiptAt: null,
        },
        'buyer-1'
      )
    ).toBe(true)
    expect(
      canConfirmAuctionReceipt(
        { status: 'paid', buyerUserId: 'buyer-1', deliveredAt: null, buyerConfirmedReceiptAt: null },
        'buyer-1'
      )
    ).toBe(false)
  })
})