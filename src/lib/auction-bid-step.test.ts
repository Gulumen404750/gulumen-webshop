import { describe, expect, it } from 'vitest'
import { stepAuctionBidAmount } from '@/lib/auction-bid-step'

describe('stepAuctionBidAmount', () => {
  const min = 1500
  const step = 100

  it('steps up from minimum on increment grid', () => {
    expect(stepAuctionBidAmount(1500, 1, min, step)).toBe(1600)
    expect(stepAuctionBidAmount(1600, 1, min, step)).toBe(1700)
  })

  it('does not step below minimum', () => {
    expect(stepAuctionBidAmount(1500, -1, min, step)).toBe(1500)
    expect(stepAuctionBidAmount(1400, -1, min, step)).toBe(1500)
  })

  it('steps down from higher grid values', () => {
    expect(stepAuctionBidAmount(1700, -1, min, step)).toBe(1600)
    expect(stepAuctionBidAmount(1600, -1, min, step)).toBe(1500)
  })

  it('snaps off-grid values to the next step on up', () => {
    expect(stepAuctionBidAmount(1550, 1, min, step)).toBe(1600)
  })

  it('snaps off-grid values down without crossing minimum', () => {
    expect(stepAuctionBidAmount(1550, -1, min, step)).toBe(1500)
  })

  it('raises below-minimum values to minimum on up', () => {
    expect(stepAuctionBidAmount(1200, 1, min, step)).toBe(1500)
  })
})