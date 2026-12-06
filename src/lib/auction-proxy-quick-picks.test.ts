import { describe, expect, it } from 'vitest'
import { formatAuctionListingMoney } from '@/lib/auction-bid-currency'
import { computeProxyQuickPickAmounts } from '@/lib/auction-proxy-quick-picks'

describe('auction-proxy-quick-picks', () => {
  it('HUF no bids: 1000 -> 1050..1200 when increment allows', () => {
    const picks = computeProxyQuickPickAmounts({
      startPriceHuf: 1000,
      currentPriceHuf: 0,
      bidCount: 0,
      bidIncrementHuf: null,
    })
    expect(picks).toEqual([1050, 1100, 1150, 1200])
    expect(formatAuctionListingMoney(1050, 'HUF')).toMatch(/1[\s\u00a0\u202f]050/)
  })

  it('skips picks below minimum next bid', () => {
    const picks = computeProxyQuickPickAmounts({
      startPriceHuf: 1000,
      currentPriceHuf: 1000,
      bidCount: 1,
      bidIncrementHuf: 100,
    })
    expect(picks.every((p) => p >= 1100)).toBe(true)
    expect(picks).not.toContain(1050)
  })

  it('EUR displays with cents', () => {
    expect(formatAuctionListingMoney(1050, 'EUR')).toMatch(/10,50/)
  })
})