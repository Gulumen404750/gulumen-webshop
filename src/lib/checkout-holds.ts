/**
 * Pont- és kuponfoglalás checkoutkor, feloldás lemondáskor.
 * A fizetés utáni finalize ugyanazokat az idempotens kulcsokat használja.
 */
import { prisma, isDbConfigured } from '@/lib/prisma'
import { applyPointDelta } from '@/lib/gamification/point-ledger'
import { POINT_TX_TYPES } from '@/lib/gamification/constants'
import { logger } from '@/lib/logger'

export class CheckoutHoldError extends Error {
  readonly code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = 'CheckoutHoldError'
    this.code = code
  }
}

type HoldOrder = {
  id: string
  orderGroupId?: string | null
  userId?: string | null
  couponId?: string | null
  secondaryCouponId?: string | null
  pointsUsed?: number | null
  giftPointsUsed?: number | null
  pointsDiscountHuf?: number | null
}

async function lockAndHoldCoupon(couponId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${couponId} FOR UPDATE`
    const coupon = await tx.coupon.findUnique({ where: { id: couponId } })
    if (!coupon) throw new CheckoutHoldError('coupon_invalid', 'Coupon not found')
    if (coupon.consumed) throw new CheckoutHoldError('coupon_exhausted', 'Coupon usage limit reached')
    if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) {
      throw new CheckoutHoldError('coupon_exhausted', 'Coupon usage limit reached')
    }
    const newUsedCount = coupon.usedCount + 1
    const exhausted = coupon.maxUses != null && newUsedCount >= coupon.maxUses
    const isFixed = coupon.discountType === 'fixed'
    const fullyConsumed = isFixed || exhausted || (coupon.maxUses ?? 1) <= newUsedCount
    await tx.coupon.update({
      where: { id: coupon.id },
      data: {
        usedCount: newUsedCount,
        ...(fullyConsumed
          ? { consumed: true, ...(isFixed || exhausted ? { active: false } : {}) }
          : {}),
      },
    })
  })
}

async function releaseHeldCoupon(couponId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${couponId} FOR UPDATE`
    const coupon = await tx.coupon.findUnique({ where: { id: couponId } })
    if (!coupon) return
    const nextUsed = Math.max(0, coupon.usedCount - 1)
    await tx.coupon.update({
      where: { id: coupon.id },
      data: {
        usedCount: nextUsed,
        consumed: false,
        active: true,
      },
    })
  })
}

export async function holdCheckoutRewards(orders: HoldOrder[]): Promise<void> {
  if (!isDbConfigured() || orders.length === 0) return

  const couponIds = new Set<string>()
  for (const order of orders) {
    if (order.couponId) couponIds.add(order.couponId)
    if (order.secondaryCouponId) couponIds.add(order.secondaryCouponId)
  }

  const heldCoupons: string[] = []
  try {
    for (const couponId of Array.from(couponIds)) {
      await lockAndHoldCoupon(couponId)
      heldCoupons.push(couponId)
    }

    const groupId = orders[0]?.orderGroupId
    if (couponIds.size > 0) {
      if (groupId) {
        await prisma.order.updateMany({
          where: { orderGroupId: groupId },
          data: { couponUsageRecorded: true },
        })
      } else {
        await prisma.order.updateMany({
          where: { id: { in: orders.map((o) => o.id) } },
          data: { couponUsageRecorded: true },
        })
      }
    }

    for (const order of orders) {
      const pointsUsed = order.pointsUsed ?? 0
      if (!order.userId || pointsUsed <= 0) continue
      await applyPointDelta({
        userId: order.userId,
        delta: -pointsUsed,
        type: POINT_TX_TYPES.PURCHASE_REDEEM,
        idempotencyKey: `purchase-redeem:${order.id}`,
        reason: 'Pont foglalás checkoutkor',
        referenceType: 'order',
        referenceId: order.id,
      })
    }
  } catch (err) {
    for (const couponId of heldCoupons) {
      try {
        await releaseHeldCoupon(couponId)
      } catch (releaseErr) {
        logger.error({ err: releaseErr, couponId }, 'checkout hold coupon rollback failed')
      }
    }
    throw err
  }
}

export async function releaseCheckoutHoldsForOrder(orderId: string): Promise<void> {
  if (!isDbConfigured()) return
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      userId: true,
      couponId: true,
      secondaryCouponId: true,
      couponUsageRecorded: true,
      orderGroupId: true,
      pointsUsed: true,
    },
  })
  if (!order) return
  if (order.status === 'paid' || order.status === 'sourcing_pending' || order.status === 'fulfilled') {
    return
  }

  if (order.userId && (order.pointsUsed ?? 0) > 0) {
    const redeem = await prisma.pointTransaction.findUnique({
      where: { idempotencyKey: `purchase-redeem:${order.id}` },
    })
    if (redeem) {
      try {
        await applyPointDelta({
          userId: order.userId,
          delta: order.pointsUsed ?? 0,
          type: POINT_TX_TYPES.REVERSAL,
          idempotencyKey: `purchase-redeem-release:${order.id}`,
          reason: 'Pontfoglalás feloldása lemondott rendelésnél',
          referenceType: 'order',
          referenceId: order.id,
        })
      } catch (err) {
        logger.error({ err, orderId }, 'checkout hold points release failed')
      }
    }
  }

  if (!order.couponUsageRecorded) return

  if (order.orderGroupId) {
    const siblings = await prisma.order.findMany({
      where: { orderGroupId: order.orderGroupId },
      select: { id: true, status: true },
    })
    const stillOpen = siblings.some(
      (s) =>
        s.id !== order.id &&
        (s.status === 'payment_pending' ||
          s.status === 'paid' ||
          s.status === 'sourcing_pending' ||
          s.status === 'fulfilled')
    )
    if (stillOpen) return
  }

  const ids = [order.couponId, order.secondaryCouponId].filter((id): id is string => Boolean(id))
  for (const couponId of ids) {
    try {
      await releaseHeldCoupon(couponId)
    } catch (err) {
      logger.error({ err, couponId, orderId }, 'checkout hold coupon release failed')
    }
  }
  if (order.orderGroupId) {
    await prisma.order.updateMany({
      where: { orderGroupId: order.orderGroupId },
      data: { couponUsageRecorded: false },
    })
  } else {
    await prisma.order.update({
      where: { id: order.id },
      data: { couponUsageRecorded: false },
    })
  }
}
