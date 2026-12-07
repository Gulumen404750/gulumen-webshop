import { describe, expect, it } from 'vitest'
import { excludeBlockedFromLuckySpinSet } from '@/lib/gamification/lucky-spin-auction-block'
import { computeLuckySpinDiscount } from '@/lib/gamification/lucky-spin'

describe('lucky-spin auction block', () => {
  it('excludeBlockedFromLuckySpinSet removes blocked ids', () => {
    const blocked = new Set(['p-auction'])
    expect(excludeBlockedFromLuckySpinSet(['p1', 'p-auction', 'p2'], blocked)).toEqual(['p1', 'p2'])
  })

  it('computeLuckySpinDiscount ignores auction-linked cart lines', () => {
    const now = new Date('2026-01-15T12:00:00Z')
    const spin = {
      id: 's1',
      userId: 'u1',
      weekId: '2026-W03',
      productIds: ['p-shop', 'p-auction'],
      priceSnapshot: { 'p-shop': 1000, 'p-auction': 2000 },
      generatedAt: new Date('2026-01-10T12:00:00Z'),
      expiresAt: new Date('2026-01-20T12:00:00Z'),
    }
    const items = [
      { productId: 'p-shop', qty: 2, priceHuf: 1000 },
      { productId: 'p-auction', qty: 1, priceHuf: 2000 },
    ]
    const blocked = new Set(['p-auction'])
    const withBlock = computeLuckySpinDiscount(items, spin, now, false, blocked)
    const withoutBlock = computeLuckySpinDiscount(items, spin, now, false)

    expect(withBlock.qualifyingItemCount).toBe(2)
    expect(withoutBlock.qualifyingItemCount).toBe(3)
    expect(withBlock.discountHuf).toBeLessThan(withoutBlock.discountHuf)
  })
})