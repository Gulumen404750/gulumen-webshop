import { afterEach, describe, expect, it, vi } from 'vitest'

const createCheckoutOrders = vi.hoisted(() => vi.fn())
const reserveSourcingSlots = vi.hoisted(() => vi.fn())
const finalizeOrderRewards = vi.hoisted(() => vi.fn())
const confirmPendingAndFinalizeOrderGroup = vi.hoisted(() => vi.fn())
const maybeSendOrderGroupConfirmationEmail = vi.hoisted(() => vi.fn())

vi.mock('@/lib/orders', async () => {
  const actual = await vi.importActual<typeof import('@/lib/orders')>('@/lib/orders')
  return { ...actual, createCheckoutOrders }
})

vi.mock('@/lib/reservations', async () => {
  const actual = await vi.importActual<typeof import('@/lib/reservations')>('@/lib/reservations')
  return { ...actual, reserveSourcingSlots }
})

vi.mock('@/lib/checkout-rewards', async () => {
  const actual = await vi.importActual<typeof import('@/lib/checkout-rewards')>('@/lib/checkout-rewards')
  return { ...actual, finalizeOrderRewards, confirmPendingAndFinalizeOrderGroup }
})

vi.mock('@/lib/order-email', async () => {
  const actual = await vi.importActual<typeof import('@/lib/order-email')>('@/lib/order-email')
  return { ...actual, maybeSendOrderGroupConfirmationEmail }
})

import { POST } from '@/app/api/checkout/route'
import {
  DummyProvider,
  PaymentNotConfiguredError,
  getPaymentProvider,
  setDefaultPaymentProvider,
} from '@/lib/payment-provider'

const originalStripeKey = process.env.STRIPE_SECRET_KEY

afterEach(() => {
  if (originalStripeKey === undefined) delete process.env.STRIPE_SECRET_KEY
  else process.env.STRIPE_SECRET_KEY = originalStripeKey
  createCheckoutOrders.mockClear()
  reserveSourcingSlots.mockClear()
  finalizeOrderRewards.mockClear()
  confirmPendingAndFinalizeOrderGroup.mockClear()
  maybeSendOrderGroupConfirmationEmail.mockClear()
})

describe('checkout fails closed without Stripe', () => {
  it('does not fall back to DummyProvider when STRIPE_SECRET_KEY is missing', async () => {
    delete process.env.STRIPE_SECRET_KEY
    setDefaultPaymentProvider(new DummyProvider())
    expect(() => getPaymentProvider()).toThrow(PaymentNotConfiguredError)
    const dummy = new DummyProvider()
    await expect(dummy.createCapturePayment()).rejects.toBeInstanceOf(PaymentNotConfiguredError)
    await expect(dummy.captureAuthorizedPayment({ transactionId: 'tx' })).resolves.toEqual({
      success: false,
      error: 'Dummy payment provider cannot capture payments',
    })
  })

  it('returns 503 and does not create, reserve, or finalize an order', async () => {
    delete process.env.STRIPE_SECRET_KEY
    const response = await POST(
      new Request('http://localhost/api/checkout', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'idempotency-key': 'stripe-missing',
        },
        body: JSON.stringify({
          items: [{ productId: 'p1', qty: 1 }],
          customer: { email: 'buyer@example.com', name: 'Buyer' },
        }),
      })
    )
    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toEqual({
      error: 'Payment provider is not configured',
      code: 'stripe_not_configured',
    })
    expect(createCheckoutOrders).not.toHaveBeenCalled()
    expect(reserveSourcingSlots).not.toHaveBeenCalled()
    expect(finalizeOrderRewards).not.toHaveBeenCalled()
    expect(confirmPendingAndFinalizeOrderGroup).not.toHaveBeenCalled()
    expect(maybeSendOrderGroupConfirmationEmail).not.toHaveBeenCalled()
  })
})
