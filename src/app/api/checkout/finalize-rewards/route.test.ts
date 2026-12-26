import { beforeEach, describe, expect, it, vi } from 'vitest'
const verifyStripePaymentIntent = vi.fn()
const verifyStripeCheckoutSession = vi.fn()
const getOrderById = vi.fn()
const getOrderByPaymentIntentId = vi.fn()
const getOrdersByGroupId = vi.fn()
const setOrderStatus = vi.fn()
const finalizeOrderRewards = vi.fn()
const finalizeOrderGroupRewards = vi.fn()
const getPaymentTransactionsByOrderId = vi.fn()
const getPaymentTransactionByProviderRef = vi.fn()

vi.mock('@/lib/stripe-payment-proof', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/stripe-payment-proof')>()
  return {
    ...actual,
    verifyStripePaymentIntent: (...args: unknown[]) => verifyStripePaymentIntent(...args),
    verifyStripeCheckoutSession: (...args: unknown[]) => verifyStripeCheckoutSession(...args),
  }
})

vi.mock('@/lib/orders', () => ({
  getOrderById: (...args: unknown[]) => getOrderById(...args),
  getOrderByPaymentIntentId: (...args: unknown[]) => getOrderByPaymentIntentId(...args),
  getOrdersByGroupId: (...args: unknown[]) => getOrdersByGroupId(...args),
  setOrderStatus: (...args: unknown[]) => setOrderStatus(...args),
}))

vi.mock('@/lib/checkout-rewards', () => ({
  finalizeOrderRewards: (...args: unknown[]) => finalizeOrderRewards(...args),
  finalizeOrderGroupRewards: (...args: unknown[]) => finalizeOrderGroupRewards(...args),
}))

vi.mock('@/lib/payment-transactions', () => ({
  getPaymentTransactionsByOrderId: (...args: unknown[]) => getPaymentTransactionsByOrderId(...args),
  getPaymentTransactionByProviderRef: (...args: unknown[]) =>
    getPaymentTransactionByProviderRef(...args),
}))

vi.mock('@/lib/logger', () => ({
  logger: { error: vi.fn(), debug: vi.fn() },
}))

describe('POST /api/checkout/finalize-rewards PaymentIntent binding', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.STRIPE_SECRET_KEY = 'sk_test_finalize'
    getOrderByPaymentIntentId.mockResolvedValue(null)
    getPaymentTransactionByProviderRef.mockResolvedValue(null)
    getPaymentTransactionsByOrderId.mockResolvedValue([
      { provider: 'stripe', amount: 2_000_000, currency: 'huf' },
    ])
    finalizeOrderRewards.mockResolvedValue({ skipped: false })
    setOrderStatus.mockResolvedValue(undefined)
  })

  it('does not mark a client-supplied unpaid order paid from another PaymentIntent', async () => {
    verifyStripePaymentIntent.mockResolvedValue({
      paid: true,
      authorized: true,
      paymentIntentId: 'pi_small',
      amountTotal: 200_000,
      currency: 'huf',
    })
    getOrderById.mockImplementation(async (id: string) => {
      if (id === 'ord_victim') {
        return {
          id: 'ord_victim',
          status: 'payment_pending',
          orderType: 'in_stock',
          totalHuf: 20_000,
        }
      }
      return null
    })

    const { POST } = await import('./route')
    const res = await POST(
      new Request('http://localhost/api/checkout/finalize-rewards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentIntentId: 'pi_small',
          orderId: 'ord_victim',
        }),
      })
    )

    expect(res.status).toBe(404)
    expect(setOrderStatus).not.toHaveBeenCalled()
    expect(getOrderById).not.toHaveBeenCalledWith('ord_victim')
  })

  it('elevates only the PaymentIntent-bound order when amount and currency match', async () => {
    verifyStripePaymentIntent.mockResolvedValue({
      paid: true,
      authorized: true,
      orderId: 'ord_paid',
      paymentIntentId: 'pi_ok',
      amountTotal: 2_000_000,
      currency: 'huf',
    })
    getOrderById.mockResolvedValue({
      id: 'ord_paid',
      status: 'payment_pending',
      orderType: 'in_stock',
      totalHuf: 20_000,
    })

    const { POST } = await import('./route')
    const res = await POST(
      new Request('http://localhost/api/checkout/finalize-rewards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentIntentId: 'pi_ok',
          orderId: 'ord_other',
        }),
      })
    )

    expect(res.status).toBe(200)
    expect(setOrderStatus).toHaveBeenCalledWith('ord_paid', 'paid')
    expect(setOrderStatus).not.toHaveBeenCalledWith('ord_other', 'paid')
    expect(finalizeOrderRewards).toHaveBeenCalledWith('ord_paid')
  })

  it('refuses elevation when the PaymentIntent amount does not match the bound order', async () => {
    verifyStripePaymentIntent.mockResolvedValue({
      paid: true,
      authorized: true,
      orderId: 'ord_paid',
      paymentIntentId: 'pi_mismatch',
      amountTotal: 200_000,
      currency: 'huf',
    })
    getOrderById.mockResolvedValue({
      id: 'ord_paid',
      status: 'payment_pending',
      orderType: 'in_stock',
      totalHuf: 20_000,
    })

    const { POST } = await import('./route')
    const res = await POST(
      new Request('http://localhost/api/checkout/finalize-rewards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentIntentId: 'pi_mismatch' }),
      })
    )

    expect(res.status).toBe(409)
    expect(setOrderStatus).not.toHaveBeenCalled()
    const body = (await res.json()) as { error?: string }
    expect(body.error).toBe('Payment amount mismatch')
  })
})
