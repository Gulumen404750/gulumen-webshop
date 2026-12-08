/**
 * Megjelenítési pénznem: HU → Ft, egyéb nyelvek → élő EUR árfolyam.
 * A pontok belső egysége továbbra is 1 pont = 1 Ft.
 */
import type { Locale } from '@/i18n/locales'
import { FALLBACK_HUF_PER_EUR, hufToEur } from '@/lib/euro-rate'
import {
  FREE_SHIPPING_THRESHOLD,
  POINTS_PER_HUF,
  PURCHASE_EARN_HUF_PER_POINT,
} from '@/lib/gamification/constants'
import { LOYALTY_MAX_PERCENT, LOYALTY_THRESHOLD_HUF } from '@/lib/loyalty-constants'

export function intlLocaleFor(locale: Locale): string {
  if (locale === 'de') return 'de-DE'
  if (locale === 'ro') return 'ro-RO'
  if (locale === 'en') return 'en-GB'
  return 'hu-HU'
}

/** Ügyféloldali dátum a felület nyelvén (ne nyers `en`/`hu` BCP-47-et használjunk). */
export function formatDisplayDate(value: string | Date, locale: Locale): string {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(intlLocaleFor(locale), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDisplayDateTime(value: string | Date, locale: Locale): string {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(intlLocaleFor(locale), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function usesEuroCopy(locale: Locale): boolean {
  return locale !== 'hu'
}

export function resolveFxRate(rate: number): number {
  return Number.isFinite(rate) && rate > 0 ? rate : FALLBACK_HUF_PER_EUR
}

export function formatHufLabel(huf: number, locale: Locale = 'hu'): string {
  const n = Math.round(Number.isFinite(huf) ? huf : 0)
  return `${n.toLocaleString(intlLocaleFor(locale))} Ft`
}

export function formatEurLabel(eur: number, locale: Locale): string {
  const abs = Math.abs(eur)
  let min = 0
  let max = 2
  if (abs > 0 && abs < 0.01) {
    min = 4
    max = 4
  } else if (abs > 0 && abs < 1) {
    min = 2
    max = 2
  }
  return `€${eur.toLocaleString(intlLocaleFor(locale), {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  })}`
}

export type ShopDisplayCurrency = 'HUF' | 'EUR' | 'RON'

/**
 * Termékkártya és részletek: a helyi összeg elöl. Megbízható árfolyam nélkül az eredeti Ft.
 * A második sor csak tájékoztató eredeti forint, ha a helyi pénznem nem Ft.
 */
export function formatShopDisplayPrice(input: {
  huf: number
  currency: ShopDisplayCurrency
  locale: Locale
  hufPerEur: number
  ronPerEur: number
  rateReliable: boolean
}): { primary: string; originalHint?: string } {
  const amount = Number.isFinite(input.huf) ? input.huf : 0
  const original = formatHufLabel(amount, input.locale)
  if (input.currency === 'HUF' || !input.rateReliable) return { primary: original }
  const hufPerEur = resolveFxRate(input.hufPerEur)
  const eur = amount / hufPerEur
  if (input.currency === 'EUR') {
    return { primary: formatEurLabel(eur, input.locale), originalHint: original }
  }
  const ronPerEur = Number.isFinite(input.ronPerEur) && input.ronPerEur > 0 ? input.ronPerEur : 0
  if (ronPerEur <= 0) return { primary: original }
  const ron = Math.round(eur * ronPerEur * 100) / 100
  const lei = new Intl.NumberFormat(intlLocaleFor(input.locale), {
    style: 'currency',
    currency: 'RON',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(ron)
  return { primary: lei, originalHint: original }
}

/**
 * HUF összeg a felület nyelvén: magyarul Ft, idegen nyelven élő EUR.
 * 1 Ft-nyi tétel (pontárfolyam) 4 tizedesjegyig, hogy ne legyen €0.00.
 */
export function formatMoneyFromHuf(huf: number, locale: Locale, rate: number): string {
  const fx = resolveFxRate(rate)
  const amount = Number.isFinite(huf) ? huf : 0
  if (!usesEuroCopy(locale)) return formatHufLabel(amount, locale)
  const oneCentHuf = fx / 100
  if (amount !== 0 && Math.abs(amount) < oneCentHuf) {
    return formatEurLabel(amount / fx, locale)
  }
  return formatEurLabel(hufToEur(amount, fx), locale)
}

export type CustomerMoneyDisplay = {
  locale: Locale
  rate: number
}

/** Chat / szerver szöveg: HU → Ft, idegen nyelv → élő EUR (ne szivárogjon HUF). */
export function formatCustomerPrice(huf: number, display?: CustomerMoneyDisplay): string {
  if (!display) return formatHufLabel(huf, 'hu')
  return formatMoneyFromHuf(huf, display.locale, display.rate)
}

export type PointsCopyVars = {
  pointValue: string
  earnAmount: string
  shippingThreshold: string
  loyaltyThreshold: string
  loyaltyMaxPercent: string
  rate: string
}

export function applyPointsCopyPlaceholders(
  text: string,
  locale: Locale,
  rate: number
): string {
  const vars = pointsCopyVars(locale, rate)
  let out = text
  for (const [key, value] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{${key}\\}`, 'g'), value)
  }
  return out
}

export function pointsCopyVars(locale: Locale, rate: number): PointsCopyVars {
  return {
    pointValue: formatMoneyFromHuf(1 / POINTS_PER_HUF, locale, rate),
    earnAmount: formatMoneyFromHuf(PURCHASE_EARN_HUF_PER_POINT, locale, rate),
    shippingThreshold: formatMoneyFromHuf(FREE_SHIPPING_THRESHOLD, locale, rate),
    loyaltyThreshold: formatMoneyFromHuf(LOYALTY_THRESHOLD_HUF, locale, rate),
    loyaltyMaxPercent: String(LOYALTY_MAX_PERCENT),
    rate: String(POINTS_PER_HUF),
  }
}
