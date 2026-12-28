/**
 * Szállítási díj a chatben: az összeg mindig a pénztár szabályaiból jön, nem a modelltől.
 */
import type { Locale } from '@/i18n/locales'
import { formatMoneyFromHuf } from '@/lib/display-money'
import {
  resolveBaseShippingFeeHuf,
  resolveFreeShippingThresholdHuf,
} from '@/lib/shipping/free-shipping-rules'
import type { FreeShippingRulesConfig } from '@/lib/shipping/free-shipping-settings'

export type ChatShippingQuote = {
  locale: Locale
  rate: number
  rules: FreeShippingRulesConfig
  countryCode?: string | null
}

export function buildShippingFeeReply(quote: ChatShippingQuote): string {
  const input = {
    channel: 'shop' as const,
    merchandiseTotalHuf: 0,
    countryCode: quote.countryCode ?? undefined,
    rules: quote.rules,
  }
  const fee = formatMoneyFromHuf(resolveBaseShippingFeeHuf(input), quote.locale, quote.rate)
  const thresholdHuf = resolveFreeShippingThresholdHuf(input)
  const threshold =
    thresholdHuf == null ? null : formatMoneyFromHuf(thresholdHuf, quote.locale, quote.rate)

  if (quote.locale === 'en') {
    return `Shipping costs ${fee}.${threshold ? ` It is free from ${threshold}.` : ''} The checkout shows the final amount.`
  }
  if (quote.locale === 'de') {
    return `Der Versand kostet ${fee}.${threshold ? ` Ab ${threshold} ist er kostenlos.` : ''} Den Endbetrag siehst du an der Kasse.`
  }
  if (quote.locale === 'ro') {
    return `Livrarea costă ${fee}.${threshold ? ` De la ${threshold} este gratuită.` : ''} Suma finală apare la finalizarea comenzii.`
  }
  return `A szállítás díja ${fee}.${threshold ? ` ${threshold} értéktől ingyenes.` : ''} A végösszeget a pénztárban látod.`
}

const MONEY = /(?:€|eur\s*)\s?\d[\d\s.,]*|\d[\d\s.,]*\s?(?:ft\b|huf\b|forint|€|eur|lei\b|ron\b)/gi

function moneyKey(value: string): string {
  return value.replace(/[^\d]/g, '')
}

/** Szállítási kérdésnél a modell csak olyan összeget írhat, amely a bolt szabályaiban is szerepel. */
export function hasUnknownShippingAmount(text: string, allowedText: string): boolean {
  const allowed = new Set((allowedText.match(MONEY) ?? []).map(moneyKey))
  return (text.match(MONEY) ?? []).some((amount) => !allowed.has(moneyKey(amount)))
}
