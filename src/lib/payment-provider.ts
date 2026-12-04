/**
 * Payment Provider Abstraction – provider-független fizetési interfész.
 * Implementációk: DummyProvider, StripeProvider (PayPal, Apple Pay, Google Pay, Klarna).
 */

import { StripeProvider } from '@/lib/stripe-provider'
import { readEnv } from '@/lib/bootstrap-auth-env'
import type { Locale } from '@/i18n/locales'
import type { CheckoutPaymentMethod } from '@/lib/checkout-payment-methods'

export type PaymentCustomer = {
  email: string
  name?: string
}

export type CreatePaymentParams = {
  /** Belső tranzakció id – webhook/callback egyezményhez. */
  transactionId: string
  /** Stripe unit amount: HUF forint, EUR cent. */
  amount: number
  currency: string
  orderId: string
  orderGroupId: string
  customer: PaymentCustomer
  paymentMethod?: CheckoutPaymentMethod
  locale?: Locale
}

/** Redirect alapú: a kliens erre az URL-re megy. */
export type PaymentResultRedirect = {
  type: 'redirect'
  url: string
  transactionId: string
}

/** Client-secret / token alapú: a kliens ezt használja (pl. Stripe Elements). */
export type PaymentResultClientSecret = {
  type: 'client_secret'
  clientSecret: string
  transactionId: string
}

/** Dummy / mock: nincs redirect, csak pending. */
export type PaymentResultPending = {
  type: 'pending'
  transactionId: string
  message?: string
}

export type CreatePaymentResult =
  | PaymentResultRedirect
  | PaymentResultClientSecret
  | PaymentResultPending

export type CaptureOrCancelResult = {
  success: boolean
  error?: string
}

export interface PaymentProvider {
  readonly name: string

  /** Azonnali terhelés (in_stock rendelés). */
  createCapturePayment(params: CreatePaymentParams): Promise<CreatePaymentResult>

  /** Előengedély / zárolás (sourcing rendelés), később capture vagy cancel. */
  createAuthorizationPayment(params: CreatePaymentParams): Promise<CreatePaymentResult>

  /** Zárolt összeg levonása (sourcing sikeres beszerzés után). */
  captureAuthorizedPayment(params: { transactionId: string }): Promise<CaptureOrCancelResult>

  /** Zárolás felszabadítása (sourcing sikertelen). */
  cancelAuthorizedPayment(params: { transactionId: string }): Promise<CaptureOrCancelResult>
}

export class PaymentNotConfiguredError extends Error {
  readonly code = 'stripe_not_configured'

  constructor(message = 'STRIPE_SECRET_KEY not configured') {
    super(message)
    this.name = 'PaymentNotConfiguredError'
  }
}

/**
 * DummyProvider – nem használható fizetésre. Nem jelöl rendelést fizetettnek
 * és nem indít capture-t. A checkout nem eshet vissza rá.
 */
export class DummyProvider implements PaymentProvider {
  readonly name = 'dummy'

  async createCapturePayment(): Promise<CreatePaymentResult> {
    throw new PaymentNotConfiguredError('Dummy payment provider is disabled')
  }

  async createAuthorizationPayment(): Promise<CreatePaymentResult> {
    throw new PaymentNotConfiguredError('Dummy payment provider is disabled')
  }

  async captureAuthorizedPayment(_params: {
    transactionId: string
  }): Promise<CaptureOrCancelResult> {
    return { success: false, error: 'Dummy payment provider cannot capture payments' }
  }

  async cancelAuthorizedPayment(_params: {
    transactionId: string
  }): Promise<CaptureOrCancelResult> {
    return { success: false, error: 'Dummy payment provider cannot cancel payments' }
  }
}

let defaultProvider: PaymentProvider | null = null

/** Beállítja az alapértelmezett providert (pl. DummyProvider vagy StripeProvider). */
export function setDefaultPaymentProvider(provider: PaymentProvider): void {
  defaultProvider = provider
}

function stripeSecretKey(): string | undefined {
  return readEnv('STRIPE_SECRET_KEY')
}

export function isStripeConfigured(): boolean {
  return Boolean(stripeSecretKey())
}

/**
 * Stripe, ha a secret key be van állítva. Hiányzó kulcsnál dob —
 * soha nem DummyProvider (az nem jelölhet rendelést fizetettnek).
 */
export function getPaymentProvider(): PaymentProvider {
  if (defaultProvider && defaultProvider.name !== 'dummy') return defaultProvider
  if (!stripeSecretKey()) {
    throw new PaymentNotConfiguredError()
  }
  defaultProvider = new StripeProvider()
  return defaultProvider
}
