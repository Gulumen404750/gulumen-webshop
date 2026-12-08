import { describe, expect, it } from 'vitest'
import { COMPLETED_AUCTION_ORDER_WHERE, PUBLIC_SELLER_RATING_ORDER_WHERE } from '@/lib/auction-seller-stats'

describe('auction seller public stats filters', () => {
  it('excludes beta and unpaid from completed sales', () => {
    expect(COMPLETED_AUCTION_ORDER_WHERE.isBetaTest).toBe(false)
    expect(COMPLETED_AUCTION_ORDER_WHERE.status).toBe('paid')
    expect(COMPLETED_AUCTION_ORDER_WHERE.buyerConfirmedReceiptAt).toEqual({ not: null })
  })

  it('public ratings require a paid order, including the public beta', () => {
    expect(PUBLIC_SELLER_RATING_ORDER_WHERE.status).toBe('paid')
    expect(PUBLIC_SELLER_RATING_ORDER_WHERE).not.toHaveProperty('isBetaTest')
  })
})