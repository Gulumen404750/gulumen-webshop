'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY,
  AUCTION_DISPLAY_CURRENCY_STORAGE_KEY,
  AUCTION_KNOWN_COUNTRY_STORAGE_KEY,
  VISITOR_DISPLAY_CURRENCY_MODE_STORAGE_KEY,
  VISITOR_DISPLAY_CURRENCY_STORAGE_KEY,
  parseStoredAuctionDisplayCurrency,
  parseStoredAuctionDisplayCurrencyMode,
  resolveVisitorDisplayCurrency,
  type AuctionDisplayCurrency,
  type AuctionDisplayCurrencyChoice,
} from '@/lib/auction-display-currency'
import { fetchAuctionFxRates, type AuctionFxRates } from '@/lib/auction-fx-rates'
import { persistKnownCountryToCookie } from '@/lib/locale-cookie'

type DisplayCurrencyContextValue = {
  displayCurrency: AuctionDisplayCurrency
  choice: AuctionDisplayCurrencyChoice
  setChoice: (choice: AuctionDisplayCurrencyChoice) => void
  /** Profil vagy országválasztó. Üres = nincs kézi ország. */
  savedCountry: string | null
  setSavedCountry: (country: string | null) => void
  /** CDN országjelzés. Nyers IP nem tárolódik. */
  detectedCountry: string | null
  fx: AuctionFxRates | null
  ready: boolean
  /** Élő API árfolyam. Fallback esetén az eredeti összeget kell mutatni. */
  rateReliable: boolean
}

const DisplayCurrencyContext = createContext<DisplayCurrencyContextValue | null>(null)

function readStoredChoice(): {
  choice: AuctionDisplayCurrencyChoice
  manual: AuctionDisplayCurrency | null
} {
  try {
    const modeRaw =
      localStorage.getItem(VISITOR_DISPLAY_CURRENCY_MODE_STORAGE_KEY) ||
      localStorage.getItem(AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY)
    const mode = parseStoredAuctionDisplayCurrencyMode(modeRaw)
    if (mode !== 'manual') return { choice: 'auto', manual: null }
    const currency = parseStoredAuctionDisplayCurrency(
      localStorage.getItem(VISITOR_DISPLAY_CURRENCY_STORAGE_KEY) ||
        localStorage.getItem(AUCTION_DISPLAY_CURRENCY_STORAGE_KEY)
    )
    if (!currency) return { choice: 'auto', manual: null }
    return { choice: currency, manual: currency }
  } catch {
    return { choice: 'auto', manual: null }
  }
}

function rememberChoice(choice: AuctionDisplayCurrencyChoice) {
  try {
    if (choice === 'auto') {
      localStorage.setItem(VISITOR_DISPLAY_CURRENCY_MODE_STORAGE_KEY, 'auto')
      localStorage.setItem(AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY, 'auto')
      return
    }
    localStorage.setItem(VISITOR_DISPLAY_CURRENCY_MODE_STORAGE_KEY, 'manual')
    localStorage.setItem(VISITOR_DISPLAY_CURRENCY_STORAGE_KEY, choice)
    localStorage.setItem(AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY, 'manual')
    localStorage.setItem(AUCTION_DISPLAY_CURRENCY_STORAGE_KEY, choice)
  } catch {
    /* privát mód */
  }
}

export function DisplayCurrencyProvider({
  children,
  initialGeoCountry = null,
}: {
  children: ReactNode
  initialGeoCountry?: string | null
}) {
  const [choice, setChoiceState] = useState<AuctionDisplayCurrencyChoice>('auto')
  const [savedCountry, setSavedCountryState] = useState<string | null>(null)
  const [geoCountry, setGeoCountry] = useState<string | null>(initialGeoCountry)
  const [browserLanguage, setBrowserLanguage] = useState<string | null>(null)
  const [fx, setFx] = useState<AuctionFxRates | null>(null)
  const [ready, setReady] = useState(false)

  const setChoice = useCallback((next: AuctionDisplayCurrencyChoice) => {
    setChoiceState(next)
    rememberChoice(next)
  }, [])

  const setSavedCountry = useCallback((country: string | null) => {
    const next = (country ?? '').trim().toUpperCase() || null
    setSavedCountryState(next)
    try {
      if (next) localStorage.setItem(AUCTION_KNOWN_COUNTRY_STORAGE_KEY, next)
      else localStorage.removeItem(AUCTION_KNOWN_COUNTRY_STORAGE_KEY)
    } catch {
      /* privát mód */
    }
    persistKnownCountryToCookie(next)
  }, [])

  useEffect(() => {
    let cancelled = false
    async function init() {
      const stored = readStoredChoice()
      let saved: string | null = null
      let browser: string | null = null
      try {
        saved = localStorage.getItem(AUCTION_KNOWN_COUNTRY_STORAGE_KEY)
        browser = navigator.language
      } catch {
        saved = null
      }
      let geo = initialGeoCountry
      if (!geo) {
        try {
          const res = await fetch('/api/geo/country', { cache: 'no-store' })
          if (res.ok) {
            const data = (await res.json()) as { countryCode?: string | null }
            geo = data.countryCode ?? null
          }
        } catch {
          geo = null
        }
      }
      if (!cancelled) {
        setChoiceState(stored.choice)
        setSavedCountryState((saved ?? '').trim().toUpperCase() || null)
        setGeoCountry(geo)
        setBrowserLanguage(browser)
      }
      const rates = await fetchAuctionFxRates()
      if (!cancelled) {
        setFx(rates)
        setReady(true)
      }
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [initialGeoCountry])

  const autoCurrency = useMemo(
    () =>
      resolveVisitorDisplayCurrency({
        savedCountry,
        geoCountry,
        browserLanguage,
      }),
    [savedCountry, geoCountry, browserLanguage]
  )
  const displayCurrency = choice === 'auto' ? autoCurrency : choice
  const rateReliable = fx?.source === 'api'

  const value = useMemo(
    () => ({
      displayCurrency,
      choice,
      setChoice,
      savedCountry,
      setSavedCountry,
      detectedCountry: geoCountry,
      fx,
      ready,
      rateReliable,
    }),
    [displayCurrency, choice, setChoice, savedCountry, setSavedCountry, geoCountry, fx, ready, rateReliable]
  )

  return <DisplayCurrencyContext.Provider value={value}>{children}</DisplayCurrencyContext.Provider>
}

export function useVisitorDisplayCurrency(): DisplayCurrencyContextValue {
  const ctx = useContext(DisplayCurrencyContext)
  if (!ctx) throw new Error('useVisitorDisplayCurrency must be used within DisplayCurrencyProvider')
  return ctx
}
