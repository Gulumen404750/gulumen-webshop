import { STORAGE_KEY, type Locale } from '@/i18n/locales'
import { AUCTION_KNOWN_COUNTRY_STORAGE_KEY } from '@/lib/auction-display-currency'
import { LOCALE_MODE_STORAGE_KEY } from '@/lib/visitor-locale'

export const LOCALE_COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 365

function writeCookie(name: string, value: string | null): void {
  if (typeof document === 'undefined') return
  if (!value) {
    document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`
    return
  }
  document.cookie = `${name}=${value}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE_SEC}; SameSite=Lax`
}

/** Kliens: ugyanaz a kulcs, mint a LocaleContext localStorage-jében. */
export function persistLocaleToCookie(locale: Locale): void {
  writeCookie(STORAGE_KEY, locale)
}

/** Csak kézi nyelvváltáskor. Az automatikus IP-nyelv nem kap ilyen sütit. */
export function persistLocaleModeToCookie(manual: boolean): void {
  writeCookie(LOCALE_MODE_STORAGE_KEY, manual ? 'manual' : null)
}

/** Kézzel választott országkód. Nyers IP nem kerül sütibe. */
export function persistKnownCountryToCookie(country: string | null): void {
  writeCookie(AUCTION_KNOWN_COUNTRY_STORAGE_KEY, country)
}
