import { cookies, headers } from 'next/headers'
import { STORAGE_KEY, type Locale } from '@/i18n/locales'
import { AUCTION_KNOWN_COUNTRY_STORAGE_KEY } from '@/lib/auction-display-currency'
import { countryCodeFromHeaders } from '@/lib/request-ip'
import { LOCALE_MODE_STORAGE_KEY, resolveRequestLocale } from '@/lib/visitor-locale'

export function getServerLocale(): Locale {
  const headerList = headers()
  const cookieStore = cookies()
  const search = headerList.get('x-search') ?? ''
  const langParam = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('lang')
  return resolveRequestLocale({
    langParam,
    localeCookie: cookieStore.get(STORAGE_KEY)?.value,
    localeMode: cookieStore.get(LOCALE_MODE_STORAGE_KEY)?.value,
    savedCountry: cookieStore.get(AUCTION_KNOWN_COUNTRY_STORAGE_KEY)?.value,
    geoCountry: countryCodeFromHeaders((name) => headerList.get(name)),
    acceptLanguage: headerList.get('accept-language'),
  })
}
