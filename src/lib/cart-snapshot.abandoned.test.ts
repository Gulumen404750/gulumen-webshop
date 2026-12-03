import { beforeEach, describe, expect, it, vi } from 'vitest'

const { updateMany } = vi.hoisted(() => ({
  updateMany: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => true,
  prisma: { coupon: { updateMany } },
}))

import { invalidatePriorAbandonedCartCoupons } from './cart-snapshot'

describe('invalidatePriorAbandonedCartCoupons', () => {
  beforeEach(() => {
    updateMany.mockReset()
    updateMany.mockResolvedValue({ count: 1 })
  })

  it('deactivates active unconsumed abandoned-cart coupons for the user', async () => {
    await invalidatePriorAbandonedCartCoupons('user-1')
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        source: 'abandoned_cart',
        active: true,
        consumed: false,
      },
      data: { active: false },
    })
  })
})