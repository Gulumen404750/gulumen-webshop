/**
 * Checkout fizetési módok: kártya, PayPal, Apple Pay / Google Pay (Express Checkout),
 * és külső finanszírozott részletfizetés (Klarna a Stripe-on).
 *
 * Belső elszámolás mindig HUF. A Stripe-terhelés:
 *  - Kártya / Apple Pay / Google Pay + HU locale → HUF
 *  - EN/DE/RO → EUR
 *  - PayPal mindig EUR (a Stripe PayPal nem támogat HUF-ot)
 *  - Klarna mindig EUR (a Stripe Klarna nem támogat HUF-ot)
 */
import type { Locale } from '@/i18n/locales'
import { getConfiguredHufPerEur, hufToEur } from '@/lib/euro-rate'

export const CHECKOUT_PAYMENT_METHODS = [
  'card',
  'paypal',
  'apple_pay',
  'google_pay',
  'klarna',
  'crypto',
] as const

export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number]

export type ChargeCurrency = 'huf' | 'eur'

/** Stripe Checkout Session payment_method_types. */
export type StripeCheckoutPaymentMethodType = 'card' | 'paypal' | 'klarna'

export function isCheckoutPaymentMethod(value: string): value is CheckoutPaymentMethod {
  return (CHECKOUT_PAYMENT_METHODS as readonly string[]).includes(value)
}

/** PayPal és Klarna: mindig EUR. Kártya/tárca: a felület valutája. */
export function resolveChargeCurrency(
  paymentMethod: CheckoutPaymentMethod,
  locale: Locale
): ChargeCurrency {
  if (paymentMethod === 'crypto') return locale === 'hu' ? 'huf' : 'eur'
  if (paymentMethod === 'klarna' || paymentMethod === 'paypal') return 'eur'
  return locale === 'hu' ? 'huf' : 'eur'
}

export function isCryptoCheckoutMethod(paymentMethod: CheckoutPaymentMethod): boolean {
  return paymentMethod === 'crypto'
}

export function isStripeCurrencyUnsupportedMessage(message: string): boolean {
  return /currency|not supported|presentment|invalid.*huf|\bhuf\b/i.test(message)
}

/**
 * Stripe unit amount: HUF and EUR are both two-decimal at charge time.
 * 12 345 Ft → 1 234 500; 10 EUR → 1 000.
 * HUF payouts are a separate Stripe rule (amounts divisible by 100).
 */
export function toStripeUnitAmount(
  amountHuf: number,
  currency: ChargeCurrency,
  hufPerEur: number = getConfiguredHufPerEur()
): number {
  const huf = Number.isFinite(amountHuf) ? amountHuf : 0
  if (currency === 'huf') return Math.round(huf) * 100
  return Math.round(hufToEur(huf, hufPerEur) * 100)
}

/** Stripe minor units → whole forints (HUF) or cents stay cents for EUR callers that need major units. */
export function fromStripeUnitAmount(amountTotal: number, currency: string): number {
  const curr = (currency || 'huf').toLowerCase()
  const amount = Number.isFinite(amountTotal) ? amountTotal : 0
  if (curr === 'huf' || curr === 'eur') return Math.round(amount) / 100
  return amount
}

/**
 * Persist Stripe `amount_total` as the shop's paid amount.
 * HUF is stored in whole forints so admin, CoinGate, and refunds share one unit.
 * EUR stays in Stripe cents, matching the previous webhook behaviour.
 */
export function stripeAmountPaidForStorage(amountTotal: number, currency: string): number {
  const curr = (currency || 'huf').toLowerCase()
  const amount = Number.isFinite(amountTotal) ? Math.round(amountTotal) : 0
  if (curr === 'huf') return Math.round(amount / 100)
  return amount
}

/**
 * Stripe `amount_refunded` és a tárolt fizetett összeg összevetése azonos egységben.
 * `chargeAmount` a Stripe Charge.amount (mindig minor unit) – ebből derül ki a régi/új HUF skála,
 * aránytalálgatás nélkül.
 */
export function stripeRefundedAmountInPaidUnits(params: {
  amountPaid: number
  amountRefunded: number
  currency: string
  chargeAmount?: number | null
}): number {
  const refunded = Number.isFinite(params.amountRefunded) ? params.amountRefunded : 0
  const currency = (params.currency || 'huf').toLowerCase()
  if (currency !== 'huf') return refunded

  const paid = Number.isFinite(params.amountPaid) ? params.amountPaid : 0
  const chargeAmount =
    typeof params.chargeAmount === 'number' && Number.isFinite(params.chargeAmount)
      ? params.chargeAmount
      : null

  if (chargeAmount != null && chargeAmount > 0 && paid > 0) {
    if (chargeAmount === paid * 100) return Math.round(refunded / 100)
    if (chargeAmount === paid) return refunded
    return Math.round((refunded * paid) / chargeAmount)
  }

  // Charge összeg nélkül: az új tárolás egész forint, a Stripe refund minor unit.
  return Math.round(refunded / 100)
}

export function stripeRefundCoversAmountPaid(params: {
  amountPaid: number
  amountRefunded: number
  currency: string
  chargeAmount?: number | null
}): boolean {
  const paid = Number.isFinite(params.amountPaid) ? params.amountPaid : 0
  const refundedPaidUnits = stripeRefundedAmountInPaidUnits(params)
  if (paid <= 0 || refundedPaidUnits <= 0) return false
  return refundedPaidUnits >= paid
}

/** Admin / public display of stored amountPaid. */
export function formatStoredAmountPaid(
  amountPaid: number,
  currency: string | null | undefined,
  orderTotalHuf?: number | null
): string {
  const curr = (currency || 'HUF').toUpperCase()
  if (curr === 'HUF') {
    if (orderTotalHuf != null && amountPaid === orderTotalHuf * 100) {
      return `${orderTotalHuf} HUF`
    }
    return `${amountPaid} HUF`
  }
  if (curr === 'EUR') return `${amountPaid} EUR`
  return `${amountPaid} ${curr}`
}

export function stripeCheckoutAmountMatches(params: {
  amountTotal: number
  currency: string
  expectedAmount: number
  expectedCurrency: string
}): boolean {
  const currency = (params.currency || 'huf').toLowerCase()
  const expectedCurrency = (params.expectedCurrency || 'huf').toLowerCase()
  return currency === expectedCurrency && params.amountTotal === Math.round(params.expectedAmount)
}

/**
 * Apple Pay / Google Pay a Stripe Checkouton a card + wallet Express Checkout.
 * PayPal és Klarna külön payment_method_type.
 */
export function stripePaymentMethodTypes(
  paymentMethod: CheckoutPaymentMethod
): StripeCheckoutPaymentMethodType[] {
  if (paymentMethod === 'crypto') return ['card']
  if (paymentMethod === 'paypal') return ['paypal']
  if (paymentMethod === 'klarna') return ['klarna']
  return ['card']
}

/**
 * Stripe Checkout Session mezők.
 * Kártya / Apple Pay / Google Pay: NE küldjünk `payment_method_types`-ot
 * (Dashboard dynamic payment methods + Express Checkout). PayPal/Klarna marad explicit.
 */
export type StripeCheckoutMethodFields = {
  payment_method_types?: StripeCheckoutPaymentMethodType[]
  excluded_payment_method_types?: Array<'paypal' | 'klarna'>
}

export function stripeCheckoutMethodFields(
  paymentMethod: CheckoutPaymentMethod
): StripeCheckoutMethodFields {
  if (paymentMethod === 'crypto') return { excluded_payment_method_types: ['paypal', 'klarna'] }
  if (paymentMethod === 'paypal') return { payment_method_types: ['paypal'] }
  if (paymentMethod === 'klarna') return { payment_method_types: ['klarna'] }
  return { excluded_payment_method_types: ['paypal', 'klarna'] }
}

export function isExpressWalletMethod(paymentMethod: CheckoutPaymentMethod): boolean {
  return paymentMethod === 'apple_pay' || paymentMethod === 'google_pay'
}

/**
 * Külső finanszírozó (Klarna): a partner a vásárláskor kifizeti a teljes összeget,
 * a jutalékot automatikusan levonja, nálunk a rendelés azonnal kifizetett.
 * Sourcing rendelésnél is capture (nem authorize), hogy a gyártás elindulhasson.
 */
export function forcesImmediateCapture(paymentMethod: CheckoutPaymentMethod): boolean {
  return paymentMethod === 'klarna'
}

/** Külső finanszírozott részletfizetés: vásárlási pont nem jár. */
export function isInstallmentPayment(paymentMethod?: string | null): boolean {
  return paymentMethod === 'klarna'
}

export function resolvePaymentMode(
  orderType: 'in_stock' | 'sourcing',
  paymentMethod: CheckoutPaymentMethod
): 'capture' | 'authorize' {
  if (forcesImmediateCapture(paymentMethod)) return 'capture'
  return orderType === 'in_stock' ? 'capture' : 'authorize'
}

export const DEFAULT_CHECKOUT_PAYMENT_METHOD: CheckoutPaymentMethod = 'card'

/** Klarna részletfizetés: a fizetendő végösszeg (kupon/pont után, szállítással) legalább ennyi. */
export const KLARNA_MIN_AMOUNT_HUF = 35_000

export function isKlarnaEligible(amountHuf: number): boolean {
  return Number.isFinite(amountHuf) && amountHuf >= KLARNA_MIN_AMOUNT_HUF
}
