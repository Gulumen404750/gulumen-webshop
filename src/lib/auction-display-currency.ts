import {
  formatAuctionListingMoney,
  normalizeAuctionListingCurrency,
} from '@/lib/auction-bid-currency'
import type { Locale } from '@/i18n/locales'
import { intlLocaleFor } from '@/lib/display-money'
import type { AuctionFxRates } from '@/lib/auction-fx-rates'
import { auctionFxValidForConversion } from '@/lib/auction-fx-rates'

export type AuctionDisplayCurrency = 'HUF' | 'EUR' | 'RON'

export const AUCTION_DISPLAY_CURRENCY_STORAGE_KEY = 'gulumen-auction-display-currency'
export const AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY = 'gulumen-auction-display-currency-mode'
export const VISITOR_DISPLAY_CURRENCY_STORAGE_KEY = 'gulumen-display-currency'
export const VISITOR_DISPLAY_CURRENCY_MODE_STORAGE_KEY = 'gulumen-display-currency-mode'
/** Profil vagy országválasztó által megjegyzett ISO ország. */
export const AUCTION_KNOWN_COUNTRY_STORAGE_KEY = 'gulumen-known-country'

export type AuctionDisplayCurrencyMode = 'auto' | 'manual'
/** Select érték: automatikus vagy kézi HUF/EUR/RON. */
export type AuctionDisplayCurrencyChoice = 'auto' | AuctionDisplayCurrency

/** Felület nyelve alapján – automatikus megjelenítési pénznem. */
export function auctionDisplayCurrencyForLocale(locale: Locale): AuctionDisplayCurrency {
  if (locale === 'hu') return 'HUF'
  if (locale === 'ro') return 'RON'
  return 'EUR'
}

export function parseStoredAuctionDisplayCurrencyMode(
  raw: string | null
): AuctionDisplayCurrencyMode {
  return (raw ?? '').trim().toLowerCase() === 'manual' ? 'manual' : 'auto'
}

/** ISO 3166-1 alpha-2 – euróövezet (tájékoztató alapértelmezett EUR). */
export const EUROZONE_COUNTRY_CODES = new Set([
  'AT',
  'BE',
  'CY',
  'DE',
  'EE',
  'ES',
  'FI',
  'FR',
  'GR',
  'HR',
  'IE',
  'IT',
  'LT',
  'LU',
  'LV',
  'MT',
  'NL',
  'PT',
  'SI',
  'SK',
  'AD',
  'MC',
  'SM',
  'VA',
])

export function defaultAuctionDisplayCurrency(countryCode: string | null | undefined): AuctionDisplayCurrency {
  return currencyForSupportedCountry(countryCode) ?? 'HUF'
}

/** HU, RO és az eurózóna. Ismeretlen ország nem pénznem. */
export function currencyForSupportedCountry(
  countryCode: string | null | undefined
): AuctionDisplayCurrency | null {
  const cc = (countryCode ?? '').trim().toUpperCase()
  if (cc === 'HU') return 'HUF'
  if (cc === 'RO') return 'RON'
  if (EUROZONE_COUNTRY_CODES.has(cc)) return 'EUR'
  return null
}

/**
 * A böngésző nyelve csak akkor ország, ha van régiócímke (en-RO, de-DE).
 * A puszta „en” vagy „hu” nem egyértelmű.
 */
export function browserRegionCountry(languageTag: string | null | undefined): string | null {
  const tag = (languageTag ?? '').trim()
  if (!tag) return null
  const parts = tag.split(/[-_]/).filter(Boolean)
  if (parts.length < 2) return null
  const region = parts[parts.length - 1].toUpperCase()
  if (!/^[A-Z]{2}$/.test(region)) return null
  return region
}

export type VisitorDisplayCurrencyInput = {
  /** Kézzel választott és megjegyzett pénznem. A nyelv nem írja felül. */
  manualCurrency?: AuctionDisplayCurrency | null
  /** Profil vagy országválasztó. */
  savedCountry?: string | null
  /** Edge/CDN ország, ha a látogató nem választott országot. */
  geoCountry?: string | null
  /** navigator.language, pl. en-RO. */
  browserLanguage?: string | null
}

/** Országválasztó: Magyarország, Románia, majd az eurózóna. */
export function visitorCountryCodes(): string[] {
  return ['HU', 'RO', ...Array.from(EUROZONE_COUNTRY_CODES).sort()]
}

/**
 * Sorrend: kézi pénznem → mentett ország → geo ország → egyértelmű böngészőrégió → HUF.
 * A felület nyelve nem szerepel a döntésben. A megadott ország akkor is lezárja a sort, ha nincs hozzá támogatott pénznem.
 */
export function resolveVisitorDisplayCurrency(
  input: VisitorDisplayCurrencyInput
): AuctionDisplayCurrency {
  if (input.manualCurrency) return input.manualCurrency
  const savedRaw = (input.savedCountry ?? '').trim()
  if (savedRaw) return currencyForSupportedCountry(savedRaw) ?? 'HUF'
  const geo = currencyForSupportedCountry(input.geoCountry)
  if (geo) return geo
  const browser = currencyForSupportedCountry(browserRegionCountry(input.browserLanguage))
  if (browser) return browser
  return 'HUF'
}

export function parseStoredAuctionDisplayCurrency(raw: string | null): AuctionDisplayCurrency | null {
  const c = (raw ?? '').trim().toUpperCase()
  if (c === 'HUF' || c === 'EUR' || c === 'RON') return c
  return null
}

/** Listing belső egység (auction-bid-currency szerint) → major összeg a listing pénznemében. */
export function listingAmountToMajor(amountMinor: number, listingCurrencyRaw: string): number {
  const listing = normalizeAuctionListingCurrency(listingCurrencyRaw)
  const amount = Math.floor(Number.isFinite(amountMinor) ? amountMinor : 0)
  if (listing === 'EUR' || listing === 'USD') return amount / 100
  return amount
}

/** Major összeg listing pénznemben → belső egység. */
export function listingAmountFromMajor(major: number, listingCurrencyRaw: string): number {
  const listing = normalizeAuctionListingCurrency(listingCurrencyRaw)
  const m = Number.isFinite(major) ? major : 0
  if (listing === 'EUR' || listing === 'USD') return Math.round(m * 100)
  return Math.round(m)
}

function listingMajorToHuf(majorListing: number, listingCurrency: string, fx: AuctionFxRates): number | null {
  const listing = normalizeAuctionListingCurrency(listingCurrency)
  if (listing === 'HUF') return majorListing
  if (listing === 'EUR' || listing === 'USD') return majorListing * fx.hufPerEur
  return null
}

function hufToDisplayMajor(huf: number, display: AuctionDisplayCurrency, fx: AuctionFxRates): number {
  if (display === 'HUF') return huf
  const eurMajor = huf / fx.hufPerEur
  if (display === 'EUR') return Math.round(eurMajor * 100) / 100
  return Math.round(eurMajor * fx.ronPerEur * 100) / 100
}

export function convertListingAmountToDisplayMajor(
  amountMinor: number,
  listingCurrencyRaw: string,
  display: AuctionDisplayCurrency,
  fx: AuctionFxRates
): number | null {
  const listing = normalizeAuctionListingCurrency(listingCurrencyRaw)
  if (display === listing) return listingAmountToMajor(amountMinor, listing)
  if (!auctionFxValidForConversion(fx)) return null
  const majorListing = listingAmountToMajor(amountMinor, listing)
  const huf = listingMajorToHuf(majorListing, listing, fx)
  if (huf == null) return null
  return hufToDisplayMajor(huf, display, fx)
}

export function formatAuctionDisplayCurrencyAmount(
  major: number,
  currency: AuctionDisplayCurrency,
  locale: Locale
): string {
  const intl = intlLocaleFor(locale)
  if (currency === 'HUF') {
    return `${Math.round(major).toLocaleString(intl)} Ft`
  }
  return new Intl.NumberFormat(intl, {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'RON' ? 2 : 2,
    maximumFractionDigits: currency === 'RON' ? 2 : 2,
  }).format(major)
}

export type AuctionDualMoneyLabels = {
  /** Aukció eredeti pénzneme – ez megy a szerverre. */
  listing: string
  /** Tájékoztató átváltás, ha van érvényes árfolyam és más a megjelenítés. */
  informative?: string
}

export function formatAuctionDualMoney(
  amountMinor: number,
  listingCurrencyRaw: string,
  display: AuctionDisplayCurrency,
  fx: AuctionFxRates,
  locale: Locale
): AuctionDualMoneyLabels {
  const listingCurrency = normalizeAuctionListingCurrency(listingCurrencyRaw)
  const listing = formatAuctionListingMoney(amountMinor, listingCurrency)
  const convertedMajor = convertListingAmountToDisplayMajor(
    amountMinor,
    listingCurrency,
    display,
    fx
  )
  if (convertedMajor == null || display === listingCurrency) {
    return { listing }
  }
  return {
    listing,
    informative: formatAuctionDisplayCurrencyAmount(convertedMajor, display, locale),
  }
}

export function joinDualMoney(labels: AuctionDualMoneyLabels): string {
  if (!labels.informative) return labels.listing
  return `≈ ${labels.informative} · ${labels.listing}`
}