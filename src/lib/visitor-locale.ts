import {
  FALLBACK_LOCALE,
  isValidLocale,
  type Locale,
} from '@/i18n/locales'

/** Kézi nyelvváltás jelölése. Enélkül az IP-ország dönthet. */
export const LOCALE_MODE_STORAGE_KEY = 'gulumen-locale-mode'

/**
 * Támogatott felületi nyelv az országból.
 * Magyarország → magyar, Románia → román, Németország és Ausztria → német.
 */
export function localeForVisitorCountry(countryCode: string | null | undefined): Locale | null {
  const cc = (countryCode ?? '').trim().toUpperCase()
  if (cc === 'HU') return 'hu'
  if (cc === 'RO') return 'ro'
  if (cc === 'DE' || cc === 'AT') return 'de'
  return null
}

/** Az első böngészőnyelv: hu / de / ro, egyébként angol. */
export function localeFromLanguageTags(tags: readonly string[] | null | undefined): Locale {
  const first = (tags ?? []).map((tag) => tag.trim()).find(Boolean)
  if (!first) return FALLBACK_LOCALE
  const lang = first.split(/[-_;]/)[0]?.trim().toLowerCase()
  if (lang === 'hu' || lang === 'de' || lang === 'ro') return lang
  return FALLBACK_LOCALE
}

export function acceptLanguageTags(header: string | null | undefined): string[] {
  if (!header?.trim()) return []
  return header
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.split(';').map((piece) => piece.trim())
      const qParam = params.find((param) => param.startsWith('q='))
      const q = qParam ? Number(qParam.slice(2)) : 1
      return { tag, q: Number.isFinite(q) ? q : 0 }
    })
    .filter((item) => item.tag && item.q > 0)
    .sort((a, b) => b.q - a.q)
    .map((item) => item.tag)
}

export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  return localeFromLanguageTags(acceptLanguageTags(header))
}

export type VisitorLocaleInput = {
  /** Kézzel választott felületi nyelv. Az IP nem írja felül. */
  manualLocale?: Locale | null
  /** Országválasztó. */
  savedCountry?: string | null
  /** CDN országjelzés, IP nélkül. */
  geoCountry?: string | null
  browserLanguageTags?: readonly string[] | null
}

/**
 * Kézi nyelv → mentett ország nyelve → IP-ország nyelve → böngésző nyelve.
 */
export function resolveVisitorLocale(input: VisitorLocaleInput): Locale {
  if (input.manualLocale) return input.manualLocale
  const country = (input.savedCountry ?? '').trim() || (input.geoCountry ?? '').trim()
  return localeForVisitorCountry(country) ?? localeFromLanguageTags(input.browserLanguageTags)
}

export function resolveRequestLocale(input: {
  langParam?: string | null
  localeCookie?: string | null
  localeMode?: string | null
  savedCountry?: string | null
  geoCountry?: string | null
  acceptLanguage?: string | null
}): Locale {
  if (input.langParam && isValidLocale(input.langParam)) return input.langParam
  const manual =
    (input.localeMode ?? '').trim().toLowerCase() === 'manual' &&
    input.localeCookie &&
    isValidLocale(input.localeCookie)
      ? input.localeCookie
      : null
  return resolveVisitorLocale({
    manualLocale: manual,
    savedCountry: input.savedCountry,
    geoCountry: input.geoCountry,
    browserLanguageTags: acceptLanguageTags(input.acceptLanguage),
  })
}
