import { describe, expect, it } from 'vitest'
import { auctionListingTextFingerprint } from '@/lib/auction-listing-translate'

describe('auctionListingTextFingerprint', () => {
  it('changes when title or description changes', () => {
    const a = auctionListingTextFingerprint('A', 'desc')
    const b = auctionListingTextFingerprint('B', 'desc')
    const c = auctionListingTextFingerprint('A', 'desc2')
    expect(a).not.toBe(b)
    expect(a).not.toBe(c)
    expect(auctionListingTextFingerprint('A', 'desc')).toBe(a)
  })
})