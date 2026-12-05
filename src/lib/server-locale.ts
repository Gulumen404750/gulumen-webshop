import { cookies } from 'next/headers'
import { DEFAULT_LOCALE, isValidLocale, STORAGE_KEY, type Locale } from '@/i18n/locales'

export function getServerLocale(): Locale {
  const value = cookies().get(STORAGE_KEY)?.value
  if (value && isValidLocale(value)) return value
  return DEFAULT_LOCALE
}