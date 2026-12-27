import { NextResponse } from 'next/server'
import { getOrderById, setOrderStatus } from '@/lib/orders'
import { getPaymentTransactionsByOrderId, updatePaymentTransactionStatus } from '@/lib/payment-transactions'
import { getPaymentProvider } from '@/lib/payment-provider'
import { logAdminAction } from '@/lib/admin-audit'
import { logger } from '@/lib/logger'
import { markReservationsCanceledByOrderId } from '@/lib/reservations'
import { requireAdminPermission } from '@/lib/admin-auth'
import { API_KEY_MACHINE_ACTOR } from '@/lib/admin-rbac'
import { sourcingMachineKeyAuthorized } from '@/lib/sourcing-machine-auth'

/**
 * POST /api/admin/sourcing/:orderId/fail
 * Sourcing rendelés sikertelen: cancel a zárolt összeg, order → sourcing_failed.
 * Auth: admin cookie vagy x-admin-key header.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params
  logger.debug({ orderId }, 'admin/sourcing/fail')

  const keyAuth = sourcingMachineKeyAuthorized(request)
  let auditActor = API_KEY_MACHINE_ACTOR
  if (!keyAuth) {
    const gate = await requireAdminPermission('sourcing:capture')
    if (!gate.ok) return gate.response
    auditActor = gate.actor
  }

  const order = await getOrderById(orderId)
  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 })
  }
  if (order.orderType !== 'sourcing') {
    return NextResponse.json(
      { error: 'Order is not a sourcing order' },
      { status: 400 }
    )
  }
  if (order.status === 'sourcing_failed') {
    try {
      const { restoreRewardsAfterSourcingFail } = await import('@/lib/sourcing-fail-restore')
      await restoreRewardsAfterSourcingFail(orderId)
    } catch (err) {
      logger.error({ err, orderId }, 'admin/sourcing/fail reward restore retry failed')
    }
    return NextResponse.json({ success: true, orderId, status: 'sourcing_failed' })
  }
  if (order.status === 'fulfilled' || order.status === 'paid') {
    return NextResponse.json(
      { error: 'Order already captured' },
      { status: 400 }
    )
  }

  const transactions = await getPaymentTransactionsByOrderId(orderId)
  const authTx = transactions.find((t) => t.mode === 'authorize' && t.status !== 'cancelled' && t.status !== 'failed')
  if (!authTx) {
    return NextResponse.json(
      { error: 'No authorization transaction found for this order' },
      { status: 400 }
    )
  }

  const provider = getPaymentProvider()
  const result = await provider.cancelAuthorizedPayment({
    transactionId: authTx.id,
  })

  if (!result.success) {
    logger.error({ orderId, error: result.error }, 'admin/sourcing/fail cancel failed')
    await logAdminAction({
      action: 'sourcing_fail',
      orderId,
      success: false,
      request,
      actor: auditActor,
      details: { error: result.error },
    })
    return NextResponse.json(
      { error: result.error || 'Cancel failed' },
      { status: 500 }
    )
  }

  await updatePaymentTransactionStatus(authTx.id, 'cancelled')
  await markReservationsCanceledByOrderId(orderId)
  await setOrderStatus(orderId, 'sourcing_failed')
  try {
    const { restoreRewardsAfterSourcingFail } = await import('@/lib/sourcing-fail-restore')
    await restoreRewardsAfterSourcingFail(orderId)
  } catch (err) {
    logger.error({ err, orderId }, 'admin/sourcing/fail reward restore failed')
  }
  await logAdminAction({
    action: 'sourcing_fail',
    orderId,
    success: true,
    request,
    actor: auditActor,
  })

  logger.debug({ orderId }, 'admin/sourcing/fail order sourcing_failed')
  return NextResponse.json({ success: true, orderId, status: 'sourcing_failed' })
}
