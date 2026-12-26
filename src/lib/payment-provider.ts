/**
 * Payment Provider Abstraction – provider-független fizetési interfész.
 * Implementációk: DummyProvider, StripeProvider (PayPal, Apple Pay, Google Pay, Klarna).
 */

import { StripeProvider } from '@/lib/stripe-provider'
import { isProductionRuntime, readEnv } from '@/lib/bootstrap-auth-env'
import type { Locale } from '@/i18n/locales'
import type { CheckoutPaymentMethod } from '@/lib/checkout-payment-methods'

export type PaymentCustomer = {
  email: string
  name?: string
}

export type CreatePaymentParams = {
  /** Belső tranzakció id – webhook/callback egyezményhez. */
  transactionId: string
  /** Stripe unit amount: HUF and EUR minor units (two-decimal). */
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
  sessionId?: string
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

/**
 * DummyProvider – mock implementáció: nem hív külső API-t,
 * mindig "pending" eredményt ad. End-to-end teszteléshez.
 */
export class DummyProvider implements PaymentProvider {
  readonly name = 'dummy'

  async createCapturePayment(params: CreatePaymentParams): Promise<CreatePaymentResult> {
    console.debug('[DummyProvider] createCapturePayment', { transactionId: params.transactionId })
    return {
      type: 'pending',
      transactionId: params.transactionId,
      message: 'Mock capture – feldolgozás alatt',
    }
  }

  async createAuthorizationPayment(params: CreatePaymentParams): Promise<CreatePaymentResult> {
    console.debug('[DummyProvider] createAuthorizationPayment', { transactionId: params.transactionId })
    return {
      type: 'pending',
      transactionId: params.transactionId,
      message: 'Mock authorization – zárolás alatt',
    }
  }

  async captureAuthorizedPayment(params: { transactionId: string }): Promise<CaptureOrCancelResult> {
    console.debug('[DummyProvider] captureAuthorizedPayment', params)
    return { success: true }
  }

  async cancelAuthorizedPayment(params: { transactionId: string }): Promise<CaptureOrCancelResult> {
    console.debug('[DummyProvider] cancelAuthorizedPayment', params)
    return { success: true }
  }
}

let defaultProvider: PaymentProvider | null = null

export class PaymentProviderUnavailableError extends Error {
  readonly code = 'payment_provider_unavailable'

  constructor(message = 'Payment provider is not configured') {
    super(message)
    this.name = 'PaymentProviderUnavailableError'
  }
}

/** Beállítja az alapértelmezett providert (pl. DummyProvider vagy StripeProvider). */
export function setDefaultPaymentProvider(provider: PaymentProvider): void {
  defaultProvider = provider
}

/** Tesztek: a cache ürítése env-váltás után. */
export function resetPaymentProviderForTests(): void {
  defaultProvider = null
}

function stripeSecretKey(): string | undefined {
  return readEnv('STRIPE_SECRET_KEY')
}

export function isStripeConfigured(): boolean {
  return Boolean(stripeSecretKey())
}

/** Dummy csak nem éles környezetben, Stripe kulcs nélkül. Élesben tilos. */
export function isDummyPaymentFallbackAllowed(): boolean {
  return !isStripeConfigured() && !isProductionRuntime()
}

/**
 * Alapértelmezett provider.
 * Stripe kulcs → Stripe. Kulcs nélkül fejlesztésben Dummy. Élesben hiba, Dummy nincs.
 */
export function getPaymentProvider(): PaymentProvider {
  if (defaultProvider) {
    if (defaultProvider.name === 'dummy' && isProductionRuntime()) {
      throw new PaymentProviderUnavailableError(
        'Dummy payment provider is not allowed in production'
      )
    }
    return defaultProvider
  }
  if (stripeSecretKey()) {
    defaultProvider = new StripeProvider()
    return defaultProvider
  }
  if (isProductionRuntime()) {
    throw new PaymentProviderUnavailableError(
      'STRIPE_SECRET_KEY is required in production'
    )
  }
  defaultProvider = new DummyProvider()
  return defaultProvider
}
