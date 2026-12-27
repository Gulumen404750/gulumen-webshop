import { describe, expect, it } from 'vitest'
import { FALLBACK_HUF_PER_EUR } from '@/lib/euro-rate'
import {
  DEFAULT_CHECKOUT_PAYMENT_METHOD,
  KLARNA_MIN_AMOUNT_HUF,
  forcesImmediateCapture,
  isCheckoutPaymentMethod,
  isExpressWalletMethod,
  isInstallmentPayment,
  isKlarnaEligible,
  isStripeCurrencyUnsupportedMessage,
  resolveChargeCurrency,
  resolvePaymentMode,
  stripeAmountPaidForStorage,
  stripeCheckoutAmountMatches,
  stripeCheckoutMethodFields,
  stripePaymentMethodTypes,
  stripeRefundCoversAmountPaid,
  toStripeUnitAmount,
} from '@/lib/checkout-payment-methods'

describe('checkout payment methods', () => {
  it('accepts the supported checkout methods', () => {
    expect(isCheckoutPaymentMethod('card')).toBe(true)
    expect(isCheckoutPaymentMethod('paypal')).toBe(true)
    expect(isCheckoutPaymentMethod('apple_pay')).toBe(true)
    expect(isCheckoutPaymentMethod('google_pay')).toBe(true)
    expect(isCheckoutPaymentMethod('klarna')).toBe(true)
    expect(isCheckoutPaymentMethod('crypto')).toBe(true)
    expect(isCheckoutPaymentMethod('bitcoin')).toBe(false)
    expect(DEFAULT_CHECKOUT_PAYMENT_METHOD).toBe('card')
  })

  it('charges HUF for Hungarian card/wallets; PayPal and Klarna always EUR', () => {
    expect(resolveChargeCurrency('card', 'hu')).toBe('huf')
    expect(resolveChargeCurrency('apple_pay', 'hu')).toBe('huf')
    expect(resolveChargeCurrency('google_pay', 'en')).toBe('eur')
    expect(resolveChargeCurrency('paypal', 'hu')).toBe('eur')
    expect(resolveChargeCurrency('paypal', 'de')).toBe('eur')
    expect(resolveChargeCurrency('card', 'ro')).toBe('eur')
    expect(resolveChargeCurrency('klarna', 'hu')).toBe('eur')
    expect(resolveChargeCurrency('klarna', 'en')).toBe('eur')
  })

  it('detects Stripe currency-unsupported errors for HUF fallback', () => {
    expect(isStripeCurrencyUnsupportedMessage('The currency huf is not supported')).toBe(true)
    expect(isStripeCurrencyUnsupportedMessage('Invalid presentment currency')).toBe(true)
    expect(isStripeCurrencyUnsupportedMessage('card declined')).toBe(false)
  })

  it('converts HUF totals to Stripe two-decimal HUF and EUR cents', () => {
    expect(toStripeUnitAmount(12_345, 'huf', FALLBACK_HUF_PER_EUR)).toBe(1_234_500)
    expect(toStripeUnitAmount(20_000, 'huf', FALLBACK_HUF_PER_EUR)).toBe(2_000_000)
    expect(toStripeUnitAmount(3950, 'eur', FALLBACK_HUF_PER_EUR)).toBe(1000)
  })

  it('stores HUF Stripe amount_total as whole forints and matches refunds', () => {
    expect(stripeAmountPaidForStorage(2_000_000, 'huf')).toBe(20_000)
    expect(stripeAmountPaidForStorage(1000, 'eur')).toBe(1000)
    expect(
      stripeRefundCoversAmountPaid({
        amountPaid: 20_000,
        amountRefunded: 2_000_000,
        currency: 'huf',
        chargeAmount: 2_000_000,
      })
    ).toBe(true)
    expect(
      stripeRefundCoversAmountPaid({
        amountPaid: 20_000,
        amountRefunded: 1_000_000,
        currency: 'huf',
        chargeAmount: 2_000_000,
      })
    ).toBe(false)
    expect(
      stripeRefundCoversAmountPaid({
        amountPaid: 20_000,
        amountRefunded: 30_000,
        currency: 'huf',
        chargeAmount: 2_000_000,
      })
    ).toBe(false)
    expect(
      stripeRefundCoversAmountPaid({
        amountPaid: 20_000,
        amountRefunded: 20_000,
        currency: 'huf',
        chargeAmount: 20_000,
      })
    ).toBe(true)
    expect(
      stripeRefundCoversAmountPaid({
        amountPaid: 20_000,
        amountRefunded: 10_000,
        currency: 'huf',
        chargeAmount: 20_000,
      })
    ).toBe(false)
  })

  it('maps wallets to card (Express Checkout) and PayPal/Klarna to their types', () => {
    expect(stripePaymentMethodTypes('card')).toEqual(['card'])
    expect(stripePaymentMethodTypes('apple_pay')).toEqual(['card'])
    expect(stripePaymentMethodTypes('google_pay')).toEqual(['card'])
    expect(stripePaymentMethodTypes('paypal')).toEqual(['paypal'])
    expect(stripePaymentMethodTypes('klarna')).toEqual(['klarna'])
    expect(isExpressWalletMethod('apple_pay')).toBe(true)
    expect(isExpressWalletMethod('paypal')).toBe(false)
  })

  it('omits payment_method_types for card so Stripe Checkout can use dashboard methods', () => {
    expect(stripeCheckoutMethodFields('card')).toEqual({
      excluded_payment_method_types: ['paypal', 'klarna'],
    })
    expect(stripeCheckoutMethodFields('apple_pay')).toEqual({
      excluded_payment_method_types: ['paypal', 'klarna'],
    })
    expect(stripeCheckoutMethodFields('paypal')).toEqual({
      payment_method_types: ['paypal'],
    })
    expect(stripeCheckoutMethodFields('klarna')).toEqual({
      payment_method_types: ['klarna'],
    })
  })

  it('captures Klarna immediately even for sourcing so the order is fully paid', () => {
    expect(forcesImmediateCapture('klarna')).toBe(true)
    expect(forcesImmediateCapture('paypal')).toBe(false)
    expect(resolvePaymentMode('sourcing', 'klarna')).toBe('capture')
    expect(resolvePaymentMode('sourcing', 'card')).toBe('authorize')
    expect(resolvePaymentMode('in_stock', 'paypal')).toBe('capture')
  })

  it('does not earn purchase points on installment (Klarna)', () => {
    expect(isInstallmentPayment('klarna')).toBe(true)
    expect(isInstallmentPayment('card')).toBe(false)
    expect(isInstallmentPayment('paypal')).toBe(false)
    expect(isInstallmentPayment(undefined)).toBe(false)
  })

  it('enables Klarna only from 35 000 Ft payable total', () => {
    expect(KLARNA_MIN_AMOUNT_HUF).toBe(35_000)
    expect(isKlarnaEligible(34_999)).toBe(false)
    expect(isKlarnaEligible(35_000)).toBe(true)
    expect(isKlarnaEligible(80_000)).toBe(true)
    expect(isKlarnaEligible(Number.NaN)).toBe(false)
  })

  it('matches Stripe webhook amounts against the stored charge currency', () => {
    expect(
      stripeCheckoutAmountMatches({
        amountTotal: 1000,
        currency: 'eur',
        expectedAmount: 1000,
        expectedCurrency: 'eur',
      })
    ).toBe(true)
    expect(
      stripeCheckoutAmountMatches({
        amountTotal: 1_234_500,
        currency: 'HUF',
        expectedAmount: 1_234_500,
        expectedCurrency: 'huf',
      })
    ).toBe(true)
    expect(
      stripeCheckoutAmountMatches({
        amountTotal: 1000,
        currency: 'eur',
        expectedAmount: 12_345,
        expectedCurrency: 'huf',
      })
    ).toBe(false)
  })
})
