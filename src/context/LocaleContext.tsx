'use client'

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react'
import {
  type Locale,
  DEFAULT_LOCALE,
  STORAGE_KEY,
  isValidLocale,
  LOCALES,
} from '@/i18n/locales'
import { getTranslations, t as translate } from '@/i18n/translations'
import { persistLocaleModeToCookie, persistLocaleToCookie } from '@/lib/locale-cookie'
import { AUCTION_KNOWN_COUNTRY_STORAGE_KEY } from '@/lib/auction-display-currency'
import {
  LOCALE_MODE_STORAGE_KEY,
  resolveVisitorLocale,
} from '@/lib/visitor-locale'

type LocaleMode = 'auto' | 'manual'

type LocaleContextValue = {
  locale: Locale
  localeMode: LocaleMode
  /** Kézi nyelv. Az IP-felismerés később sem írja felül. */
  setLocale: (locale: Locale) => void
  /** Országból következő nyelv. Kézi nyelv mellett nem fut le. */
  setAutoLocale: (locale: Locale) => void
  t: (key: string, params?: Record<string, string | number>) => string
}

const LocaleContext = createContext<LocaleContextValue | null>(null)

export function LocaleProvider({
  children,
  initialLocale = DEFAULT_LOCALE,
  initialGeoCountry = null,
}: {
  children: ReactNode
  initialLocale?: Locale
  /** Szerver által felismert ország. Üresnél a kliens kérdezi le. */
  initialGeoCountry?: string | null
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)
  const [localeMode, setLocaleMode] = useState<LocaleMode>('auto')
  const [mounted, setMounted] = useState(false)
  const modeRef = useRef<LocaleMode>('auto')

  const rememberManual = useCallback((next: Locale) => {
    modeRef.current = 'manual'
    setLocaleMode('manual')
    setLocaleState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
      localStorage.setItem(LOCALE_MODE_STORAGE_KEY, 'manual')
    } catch {
      /* privát mód */
    }
    persistLocaleToCookie(next)
    persistLocaleModeToCookie(true)
    document.documentElement.lang = next
  }, [])

  const applyAuto = useCallback((next: Locale) => {
    if (modeRef.current === 'manual') return
    setLocaleState(next)
    persistLocaleToCookie(next)
    document.documentElement.lang = next
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    let cancelled = false
    setMounted(true)

    async function init() {
      const params = new URLSearchParams(window.location.search)
      const langParam = params.get('lang')
      if (langParam && isValidLocale(langParam)) {
        rememberManual(langParam)
        return
      }

      let storedMode: string | null = null
      let storedLocale: string | null = null
      let savedCountry: string | null = null
      try {
        storedMode = localStorage.getItem(LOCALE_MODE_STORAGE_KEY)
        storedLocale = localStorage.getItem(STORAGE_KEY)
        savedCountry = localStorage.getItem(AUCTION_KNOWN_COUNTRY_STORAGE_KEY)
      } catch {
        storedMode = null
      }
      if (storedMode === 'manual' && storedLocale && isValidLocale(storedLocale)) {
        rememberManual(storedLocale)
        return
      }

      let geoCountry = initialGeoCountry
      if (!geoCountry) {
        try {
          const res = await fetch('/api/geo/country', { cache: 'no-store' })
          if (res.ok) {
            const data = (await res.json()) as { countryCode?: string | null }
            geoCountry = data.countryCode ?? null
          }
        } catch {
          geoCountry = null
        }
      }
      if (cancelled || modeRef.current === 'manual') return
      const tags =
        navigator.languages && navigator.languages.length > 0
          ? navigator.languages
          : [navigator.language]
      applyAuto(
        resolveVisitorLocale({
          savedCountry,
          geoCountry,
          browserLanguageTags: tags,
        })
      )
    }

    void init()
    return () => {
      cancelled = true
    }
  }, [applyAuto, initialGeoCountry, rememberManual])

  const setLocale = useCallback(
    (next: Locale) => {
      rememberManual(next)
      const url = new URL(window.location.href)
      url.searchParams.set('lang', next)
      window.history.replaceState(null, '', url.toString())
    },
    [rememberManual]
  )

  const setAutoLocale = useCallback(
    (next: Locale) => {
      applyAuto(next)
    },
    [applyAuto]
  )

  useEffect(() => {
    if (mounted && typeof document !== 'undefined') document.documentElement.lang = locale
  }, [mounted, locale])

  const effectiveLocale: Locale = mounted ? locale : initialLocale
  const dict = useMemo(() => getTranslations(effectiveLocale), [effectiveLocale])
  const t = useCallback(
    (key: string, params?: Record<string, string | number>) => translate(dict, key, params),
    [dict]
  )

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale: effectiveLocale,
      localeMode,
      setLocale,
      setAutoLocale,
      t,
    }),
    [effectiveLocale, localeMode, setLocale, setAutoLocale, t]
  )

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext)
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider')
  return ctx
}

export { LOCALES }
