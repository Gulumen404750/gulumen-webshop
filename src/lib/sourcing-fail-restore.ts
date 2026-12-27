/**
 * Sikertelen sourcing: zárolt fizetés után a checkoutkor levont pont és kupon
 * egyszer visszaáll. A teljes refund üzleti szabálya (pont/kupon nem jár vissza)
 * ettől külön marad.
 */
import { prisma, isDbConfigured } from '@/lib/prisma'
import { applyPointDelta } from '@/lib/gamification/point-ledger'
import { POINT_TX_TYPES } from '@/lib/gamification/constants'
import { restoreGiftPointsForUser } from '@/lib/gamification/gift-points'
import { clawBackPoints } from '@/lib/gamification/point-ledger'
import { parseAppliedCoupons } from '@/lib/checkout-rewards'
import { sendSourcingFailedEmail } from '@/lib/order-email'
import { logger } from '@/lib/logger'

async function releaseCouponWithoutReactivatingAdminDisable(couponId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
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
  })
}

export async function restoreRewardsAfterSourcingFail(orderId: string): Promise<{
  restored: boolean
  alreadyRestored: boolean
}> {
  if (!isDbConfigured()) return { restored: false, alreadyRestored: false }

  const claimed = await prisma.order.updateMany({
    where: { id: orderId, rewardsRestored: false },
    data: { rewardsRestored: true },
  })
  if (claimed.count === 0) {
    const existing = await prisma.order.findUnique({
      where: { id: orderId },
      select: { rewardsRestored: true },
    })
    return { restored: Boolean(existing?.rewardsRestored), alreadyRestored: true }
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      userId: true,
      customerEmail: true,
      customerName: true,
      pointsUsed: true,
      giftPointsUsed: true,
      couponId: true,
      secondaryCouponId: true,
      couponUsageRecorded: true,
      appliedCoupons: true,
      orderGroupId: true,
      totalHuf: true,
    },
  })
  if (!order) return { restored: false, alreadyRestored: false }

  try {
    if (order.userId && (order.pointsUsed ?? 0) > 0) {
      await applyPointDelta({
        userId: order.userId,
        delta: order.pointsUsed ?? 0,
        type: POINT_TX_TYPES.REVERSAL,
        idempotencyKey: `sourcing-fail-restore:${order.id}`,
        reason: 'Sikertelen beszerzés: felhasznált pontok visszaállítása',
        referenceType: 'order',
        referenceId: order.id,
      })
      if ((order.giftPointsUsed ?? 0) > 0) {
        await restoreGiftPointsForUser(order.userId, order.giftPointsUsed ?? 0)
      }
    }

    if (order.userId) {
      const earned = await prisma.pointTransaction.findFirst({
        where: {
          userId: order.userId,
          type: POINT_TX_TYPES.PURCHASE_EARN,
          referenceId: order.id,
        },
        select: { delta: true },
      })
      if ((earned?.delta ?? 0) > 0) {
        await clawBackPoints({
          userId: order.userId,
          amount: earned!.delta,
          idempotencyKey: `sourcing-fail-earn-clawback:${order.id}`,
          reason: 'Sikertelen beszerzés: vásárlási pont visszavonása',
          referenceType: 'order',
          referenceId: order.id,
        })
      }
    }

    if (order.couponUsageRecorded) {
      let releaseCoupons = true
      if (order.orderGroupId) {
        const siblings = await prisma.order.findMany({
          where: { orderGroupId: order.orderGroupId },
          select: { id: true, status: true },
        })
        const siblingKeepsCoupon = siblings.some(
          (s) =>
            s.id !== order.id &&
            (s.status === 'paid' ||
              s.status === 'sourcing_pending' ||
              s.status === 'fulfilled' ||
              s.status === 'payment_pending')
        )
        if (siblingKeepsCoupon) releaseCoupons = false
      }
      if (releaseCoupons) {
        const ids = [order.couponId, order.secondaryCouponId].filter((id): id is string => Boolean(id))
        for (const couponId of ids) {
          await releaseCouponWithoutReactivatingAdminDisable(couponId)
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
    }

    const applied = parseAppliedCoupons(order.appliedCoupons)
    if (order.userId) {
      for (const kind of applied) {
        if (kind !== 'cat' && kind !== 'registration') continue
        await prisma.userPromoCoupon.updateMany({
          where: { userId: order.userId, kind, status: { in: ['used', 'held'] } },
          data: { status: 'claimed', usedAt: null, holdGroupId: null },
        })
      }
    }
    if (applied.includes('welcome') && order.customerEmail) {
      const email = order.customerEmail.trim().toLowerCase()
      await prisma.user.updateMany({
        where: { email, hasRedeemedWelcomeCoupon: true },
        data: { hasRedeemedWelcomeCoupon: false, welcomeCouponHoldGroupId: null },
      })
      await prisma.marketingConsent.updateMany({
        where: { email, hasRedeemedWelcomeCoupon: true },
        data: { hasRedeemedWelcomeCoupon: false, welcomeCouponHoldGroupId: null },
      })
    }

    if (order.customerEmail) {
      try {
        await sendSourcingFailedEmail({
          to: order.customerEmail,
          orderId: order.id,
          customerName: order.customerName,
          totalHuf: order.totalHuf,
        })
      } catch (err) {
        logger.error({ err, orderId }, 'sourcing fail customer email failed')
      }
    }

    return { restored: true, alreadyRestored: false }
  } catch (err) {
    await prisma.order.update({
      where: { id: orderId },
      data: { rewardsRestored: false },
    })
    logger.error({ err, orderId }, 'sourcing fail reward restore failed')
    throw err
  }
}
