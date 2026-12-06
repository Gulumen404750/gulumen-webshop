import { describe, expect, it } from 'vitest'
import { getAdminSalePhase } from '@/lib/admin-sale-phase'

const base = {
  onSale: true,
  discountPriceHuf: 800,
  priceHuf: 1000,
} as const

describe('getAdminSalePhase', () => {
  const now = new Date('2026-06-15T12:00:00.000Z')

  it('running when in window', () => {
    expect(
      getAdminSalePhase(
        {
          ...base,
          saleStartAt: '2026-06-01T00:00:00.000Z',
          saleEndAt: '2026-07-01T00:00:00.000Z',
        },
        now
      )
    ).toBe('running')
  })

  it('scheduled before start', () => {
    expect(
      getAdminSalePhase(
        {
          ...base,
          saleStartAt: '2026-06-20T00:00:00.000Z',
          saleEndAt: '2026-07-01T00:00:00.000Z',
        },
        now
      )
    ).toBe('scheduled')
  })

  it('ended after end', () => {
    expect(
      getAdminSalePhase(
        {
          ...base,
          saleStartAt: '2026-05-01T00:00:00.000Z',
          saleEndAt: '2026-06-01T00:00:00.000Z',
        },
        now
      )
    ).toBe('ended')
  })
})