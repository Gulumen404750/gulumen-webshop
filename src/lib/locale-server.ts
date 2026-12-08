import 'server-only'

import { cookies, headers } from 'next/headers'
import { AUCTION_KNOWN_COUNTRY_STORAGE_KEY } from '@/lib/auction-display-currency'
import { countryCodeFromHeaders } from '@/lib/request-ip'
import { LOCALE_MODE_STORAGE_KEY, resolveRequestLocale } from '@/lib/visitor-locale'
import { STORAGE_KEY, type Locale } from '@/i18n/locales'

export async function getServerLocale(): Promise<Locale> {
  const headersList = await headers()
  const cookieStore = await cookies()
  const search = headersList.get('x-search') ?? ''
  const langParam = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('lang')
  return resolveRequestLocale({
    langParam,
    localeCookie: cookieStore.get(STORAGE_KEY)?.value,
    localeMode: cookieStore.get(LOCALE_MODE_STORAGE_KEY)?.value,
    savedCountry: cookieStore.get(AUCTION_KNOWN_COUNTRY_STORAGE_KEY)?.value,
    geoCountry: countryCodeFromHeaders((name) => headersList.get(name)),
    acceptLanguage: headersList.get('accept-language'),
  })
}
