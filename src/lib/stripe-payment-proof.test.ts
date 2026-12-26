import { describe, expect, it } from 'vitest'
import {
  boundOrderIdFromProof,
  canElevateOrderFromProof,
  paymentProofMatchesOrderCharge,
  type StripePaymentProof,
} from './stripe-payment-proof'

function proof(partial: Partial<StripePaymentProof>): StripePaymentProof {
  return {
    paid: false,
    authorized: false,
    ...partial,
  }
}

describe('canElevateOrderFromProof', () => {
  it('allows elevation when payment_status paid', () => {
    expect(canElevateOrderFromProof(proof({ paid: true }))).toBe(true)
  })

  it('allows elevation when authorize requires_capture / succeeded', () => {
    expect(canElevateOrderFromProof(proof({ authorized: true }))).toBe(true)
  })

  it('denies elevation without payment proof', () => {
    expect(canElevateOrderFromProof(proof({}))).toBe(false)
  })
})

const paidProof = (overrides: Partial<StripePaymentProof> = {}): StripePaymentProof => ({
  paid: true,
  authorized: true,
  orderId: 'ord_paid',
  amountTotal: 2_000_000,
  currency: 'huf',
  paymentIntentId: 'pi_1',
  ...overrides,
})

describe('boundOrderIdFromProof', () => {
  it('returns only the server-side PaymentIntent order id', () => {
    expect(boundOrderIdFromProof(paidProof())).toBe('ord_paid')
    expect(boundOrderIdFromProof(paidProof({ orderId: undefined }))).toBeUndefined()
  })
})

describe('paymentProofMatchesOrderCharge', () => {
  it('accepts a HUF PaymentIntent whose minor-unit amount matches the order', () => {
    expect(
      paymentProofMatchesOrderCharge({
        proof: paidProof(),
        orderTotalHuf: 20_000,
      })
    ).toBe(true)
  })

  it('rejects a smaller previous PaymentIntent against a larger unpaid order', () => {
    expect(
      paymentProofMatchesOrderCharge({
        proof: paidProof({ amountTotal: 200_000, orderId: 'ord_small' }),
        orderTotalHuf: 20_000,
      })
    ).toBe(false)
  })

  it('rejects a currency mismatch', () => {
    expect(
      paymentProofMatchesOrderCharge({
        proof: paidProof({ currency: 'eur', amountTotal: 2_000_000 }),
        orderTotalHuf: 20_000,
        expectedAmount: 2_000_000,
        expectedCurrency: 'huf',
      })
    ).toBe(false)
  })

  it('matches the stored Stripe transaction amount when present', () => {
    expect(
      paymentProofMatchesOrderCharge({
        proof: paidProof({ amountTotal: 1_234_500 }),
        orderTotalHuf: 99_999,
        expectedAmount: 1_234_500,
        expectedCurrency: 'huf',
      })
    ).toBe(true)
  })
})
