import { describe, expect, it } from 'vitest'
import { planAutoBidSave } from '@/lib/auction-auto-bid-save'

describe('planAutoBidSave', () => {
  const incrementOpts = { customIncrement: 100 as number | null, listingCreatedAt: null }

  it('high bidder saves proxy without bid (1000 lead, 1600 max)', () => {
    const plan = planAutoBidSave({
      maxAmountHuf: 1600,
      isHighBidder: true,
      currentPriceHuf: 1000,
      startPriceHuf: 1000,
      hasBids: true,
      incrementOpts,
    })
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.mode).toBe('proxy_only')
    if (plan.mode !== 'proxy_only') return
    expect(plan.message).toMatch(/Automatikus licit aktív, maximum: 1[\s\u00a0]?600 Ft\./)
  })

  it('rejects proxy max below current price when leading', () => {
    const plan = planAutoBidSave({
      maxAmountHuf: 900,
      isHighBidder: true,
      currentPriceHuf: 1000,
      startPriceHuf: 1000,
      hasBids: true,
      incrementOpts,
    })
    expect(plan.ok).toBe(false)
  })

  it('non-leader opens at minimum next bid', () => {
    const plan = planAutoBidSave({
      maxAmountHuf: 1600,
      isHighBidder: false,
      currentPriceHuf: 1000,
      startPriceHuf: 1000,
      hasBids: true,
      incrementOpts,
    })
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.mode).toBe('proxy_and_opening_bid')
    if (plan.mode !== 'proxy_and_opening_bid') return
    expect(plan.openingBidHuf).toBe(1100)
  })
})