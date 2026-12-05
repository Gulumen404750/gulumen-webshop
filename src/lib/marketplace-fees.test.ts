import { describe, expect, it } from 'vitest'
import { computeMarketplaceFees } from '@/lib/marketplace-fees'

describe('marketplace-fees', () => {
  it('defaults 5% seller 0% buyer', () => {
    const f = computeMarketplaceFees(10_000)
    expect(f.sellerFeeHuf).toBe(500)
    expect(f.buyerFeeHuf).toBe(0)
  })
})