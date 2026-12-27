/**
 * Pont- és kuponfoglalás checkoutkor, feloldás lemondáskor.
 * A foglalás és a feloldás rendeléscsoportonként egy tranzakcióban fut.
 * A fizetés utáni finalize ugyanazokat az idempotens kulcsokat használja.
 */
import { prisma, isDbConfigured } from '@/lib/prisma'
import { applyPointDeltaWithTx } from '@/lib/gamification/point-ledger'
import { POINT_TX_TYPES } from '@/lib/gamification/constants'
import { logger } from '@/lib/logger'
import type { Prisma } from '@prisma/client'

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
  appliedCoupons?: unknown
  customerEmail?: string | null
}

const HOLD_NONE = 'none'
const HOLD_HELD = 'held'
const HOLD_RELEASED = 'released'
const HOLD_CONSUMED = 'consumed'

function parseHoldCoupons(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string')
}

function groupKey(orders: HoldOrder[]): string {
  return orders[0]?.orderGroupId || orders[0]?.id || ''
}

async function lockAndHoldCoupon(tx: Prisma.TransactionClient, couponId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${couponId} FOR UPDATE`
  const coupon = await tx.coupon.findUnique({ where: { id: couponId } })
  if (!coupon) throw new CheckoutHoldError('coupon_invalid', 'Coupon not found')
  if (!coupon.active) throw new CheckoutHoldError('coupon_inactive', 'Coupon inactive')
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
}

async function releaseHeldCoupon(tx: Prisma.TransactionClient, couponId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Coupon" WHERE id = ${couponId} FOR UPDATE`
  const coupon = await tx.coupon.findUnique({ where: { id: couponId } })
  if (!coupon) return
  const nextUsed = Math.max(0, coupon.usedCount - 1)
  const stillExhausted = coupon.maxUses != null && nextUsed >= coupon.maxUses
  const adminDisabled = coupon.active === false && coupon.consumed === false
  const expired = coupon.validUntil != null && coupon.validUntil.getTime() <= Date.now()
  await tx.coupon.update({
    where: { id: coupon.id },
    data: {
      usedCount: nextUsed,
      consumed: stillExhausted,
      ...(adminDisabled || expired ? {} : { active: stillExhausted ? coupon.active : true }),
    },
  })
}

async function holdPromoCoupons(
  tx: Prisma.TransactionClient,
  userId: string,
  kinds: string[],
  holdGroupId: string
): Promise<void> {
  for (const kind of kinds) {
    if (kind !== 'cat' && kind !== 'registration') continue
    const row = await tx.userPromoCoupon.findUnique({
      where: { userId_kind: { userId, kind } },
    })
    if (!row) throw new CheckoutHoldError('coupon_invalid', 'Promo coupon not found')
    if (row.status === 'held' && row.holdGroupId === holdGroupId) continue
    if (row.status !== 'claimed') {
      throw new CheckoutHoldError('coupon_used', 'Promo coupon already used')
    }
    await tx.userPromoCoupon.update({
      where: { id: row.id },
      data: { status: 'held', holdGroupId },
    })
  }
}

async function releasePromoCoupons(
  tx: Prisma.TransactionClient,
  userId: string,
  holdGroupId: string
): Promise<void> {
  await tx.userPromoCoupon.updateMany({
    where: { userId, status: 'held', holdGroupId },
    data: { status: 'claimed', holdGroupId: null, usedAt: null },
  })
}

async function holdWelcomeCoupon(
  tx: Prisma.TransactionClient,
  email: string,
  holdGroupId: string
): Promise<void> {
  const emailNorm = email.trim().toLowerCase()
  if (!emailNorm) return
  const user = await tx.user.findUnique({
    where: { email: emailNorm },
    select: { id: true, hasRedeemedWelcomeCoupon: true, welcomeCouponHoldGroupId: true },
  })
  if (user?.hasRedeemedWelcomeCoupon) {
    throw new CheckoutHoldError('coupon_used', 'Welcome coupon already used')
  }
  if (user?.welcomeCouponHoldGroupId && user.welcomeCouponHoldGroupId !== holdGroupId) {
    throw new CheckoutHoldError('coupon_used', 'Welcome coupon already held')
  }
  const consent = await tx.marketingConsent.findUnique({
    where: { email: emailNorm },
    select: { hasRedeemedWelcomeCoupon: true, welcomeCouponHoldGroupId: true },
  })
  if (consent?.hasRedeemedWelcomeCoupon) {
    throw new CheckoutHoldError('coupon_used', 'Welcome coupon already used')
  }
  if (consent?.welcomeCouponHoldGroupId && consent.welcomeCouponHoldGroupId !== holdGroupId) {
    throw new CheckoutHoldError('coupon_used', 'Welcome coupon already held')
  }
  if (user) {
    await tx.user.update({
      where: { id: user.id },
      data: { welcomeCouponHoldGroupId: holdGroupId },
    })
  }
  if (consent) {
    await tx.marketingConsent.update({
      where: { email: emailNorm },
      data: { welcomeCouponHoldGroupId: holdGroupId },
    })
  }
}

async function releaseWelcomeCoupon(
  tx: Prisma.TransactionClient,
  email: string,
  holdGroupId: string
): Promise<void> {
  const emailNorm = email.trim().toLowerCase()
  if (!emailNorm) return
  await tx.user.updateMany({
    where: { email: emailNorm, welcomeCouponHoldGroupId: holdGroupId, hasRedeemedWelcomeCoupon: false },
    data: { welcomeCouponHoldGroupId: null },
  })
  await tx.marketingConsent.updateMany({
    where: {
      email: emailNorm,
      welcomeCouponHoldGroupId: holdGroupId,
      hasRedeemedWelcomeCoupon: false,
    },
    data: { welcomeCouponHoldGroupId: null },
  })
}

export async function holdCheckoutRewards(orders: HoldOrder[]): Promise<void> {
  if (!isDbConfigured() || orders.length === 0) return

  const ids = orders.map((o) => o.id)
  const holdGroupId = groupKey(orders)

  await prisma.$transaction(async (tx) => {
    const locked = await tx.order.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        checkoutHoldState: true,
        userId: true,
        couponId: true,
        secondaryCouponId: true,
        pointsUsed: true,
        appliedCoupons: true,
        customerEmail: true,
        orderGroupId: true,
      },
    })
    if (locked.length === 0) return
    if (locked.every((o) => o.checkoutHoldState === HOLD_HELD || o.checkoutHoldState === HOLD_CONSUMED)) {
      return
    }

    const couponIds = new Set<string>()
    for (const order of locked) {
      if (order.couponId) couponIds.add(order.couponId)
      if (order.secondaryCouponId) couponIds.add(order.secondaryCouponId)
    }
    for (const couponId of Array.from(couponIds)) {
      await lockAndHoldCoupon(tx, couponId)
    }

    const applied = parseHoldCoupons(locked[0]?.appliedCoupons)
    const userId = locked.find((o) => o.userId)?.userId
    if (userId) {
      await holdPromoCoupons(tx, userId, applied, holdGroupId)
    }
    if (applied.includes('welcome')) {
      const email = locked.find((o) => o.customerEmail)?.customerEmail
      if (email) await holdWelcomeCoupon(tx, email, holdGroupId)
    }

    for (const order of locked) {
      const pointsUsed = order.pointsUsed ?? 0
      if (!order.userId || pointsUsed <= 0) continue
      await applyPointDeltaWithTx(tx, {
        userId: order.userId,
        delta: -pointsUsed,
        type: POINT_TX_TYPES.PURCHASE_REDEEM,
        idempotencyKey: `purchase-redeem:${order.id}`,
        reason: 'Pont foglalás checkoutkor',
        referenceType: 'order',
        referenceId: order.id,
      })
    }

    await tx.order.updateMany({
      where: { id: { in: locked.map((o) => o.id) } },
      data: {
        checkoutHoldState: HOLD_HELD,
        ...(couponIds.size > 0 ? { couponUsageRecorded: true } : {}),
      },
    })
  })
}

export async function markCheckoutHoldsConsumed(orderId: string): Promise<void> {
  if (!isDbConfigured()) return
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderGroupId: true },
  })
  if (!order) return
  if (order.orderGroupId) {
    await prisma.order.updateMany({
      where: { orderGroupId: order.orderGroupId, checkoutHoldState: HOLD_HELD },
      data: { checkoutHoldState: HOLD_CONSUMED },
    })
  } else {
    await prisma.order.updateMany({
      where: { id: order.id, checkoutHoldState: HOLD_HELD },
      data: { checkoutHoldState: HOLD_CONSUMED },
    })
  }
}

export async function releaseCheckoutHoldsForOrder(orderId: string): Promise<void> {
  if (!isDbConfigured()) return

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        userId: true,
        couponId: true,
        secondaryCouponId: true,
        couponUsageRecorded: true,
        checkoutHoldState: true,
        orderGroupId: true,
        pointsUsed: true,
        appliedCoupons: true,
        customerEmail: true,
      },
    })
    if (!order) return
    if (order.status === 'paid' || order.status === 'sourcing_pending' || order.status === 'fulfilled') {
      return
    }
    if (order.checkoutHoldState === HOLD_RELEASED || order.checkoutHoldState === HOLD_CONSUMED) {
      return
    }

    if (order.userId && (order.pointsUsed ?? 0) > 0) {
      const redeem = await tx.pointTransaction.findUnique({
        where: { idempotencyKey: `purchase-redeem:${order.id}` },
      })
      if (redeem) {
        await applyPointDeltaWithTx(tx, {
          userId: order.userId,
          delta: order.pointsUsed ?? 0,
          type: POINT_TX_TYPES.REVERSAL,
          idempotencyKey: `purchase-redeem-release:${order.id}`,
          reason: 'Pontfoglalás feloldása lemondott rendelésnél',
          referenceType: 'order',
          referenceId: order.id,
        })
      }
    }

    const holdGroupId = order.orderGroupId || order.id
    if (order.userId) {
      await releasePromoCoupons(tx, order.userId, holdGroupId)
    }
    if (order.customerEmail) {
      await releaseWelcomeCoupon(tx, order.customerEmail, holdGroupId)
    }

    let releaseCoupons = Boolean(order.couponUsageRecorded) || order.checkoutHoldState === HOLD_HELD
    if (releaseCoupons && order.orderGroupId) {
      const siblings = await tx.order.findMany({
        where: { orderGroupId: order.orderGroupId },
        select: { id: true, status: true, checkoutHoldState: true },
      })
      const stillOpen = siblings.some(
        (s) =>
          s.id !== order.id &&
          (s.status === 'payment_pending' ||
            s.status === 'paid' ||
            s.status === 'sourcing_pending' ||
            s.status === 'fulfilled')
      )
      if (stillOpen) {
        await tx.order.update({
          where: { id: order.id },
          data: { checkoutHoldState: HOLD_RELEASED },
        })
        return
      }
    }

    if (releaseCoupons) {
      const ids = [order.couponId, order.secondaryCouponId].filter((id): id is string => Boolean(id))
      for (const couponId of ids) {
        await releaseHeldCoupon(tx, couponId)
      }
    }

    if (order.orderGroupId) {
      await tx.order.updateMany({
        where: { orderGroupId: order.orderGroupId },
        data: { couponUsageRecorded: false, checkoutHoldState: HOLD_RELEASED },
      })
    } else {
      await tx.order.update({
        where: { id: order.id },
        data: { couponUsageRecorded: false, checkoutHoldState: HOLD_RELEASED },
      })
    }
  }).catch((err) => {
    logger.error({ err, orderId }, 'checkout hold release failed')
    throw err
  })
}
