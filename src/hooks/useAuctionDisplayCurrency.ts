'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocale } from '@/context/LocaleContext'
import {
  AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY,
  AUCTION_DISPLAY_CURRENCY_STORAGE_KEY,
  auctionDisplayCurrencyForLocale,
  parseStoredAuctionDisplayCurrency,
  parseStoredAuctionDisplayCurrencyMode,
  type AuctionDisplayCurrency,
  type AuctionDisplayCurrencyChoice,
  type AuctionDisplayCurrencyMode,
} from '@/lib/auction-display-currency'
import { fetchAuctionFxRates, type AuctionFxRates } from '@/lib/auction-fx-rates'

export function useAuctionDisplayCurrency() {
  const { locale } = useLocale()
  const [mode, setMode] = useState<AuctionDisplayCurrencyMode>('auto')
  const [manualCurrency, setManualCurrency] = useState<AuctionDisplayCurrency>('HUF')
  const [fx, setFx] = useState<AuctionFxRates | null>(null)
  const [ready, setReady] = useState(false)

  const displayCurrency = useMemo(
    () => (mode === 'auto' ? auctionDisplayCurrencyForLocale(locale) : manualCurrency),
    [mode, manualCurrency, locale]
  )

  const currencyChoice: AuctionDisplayCurrencyChoice = mode === 'auto' ? 'auto' : manualCurrency

  const setCurrencyChoice = useCallback((choice: AuctionDisplayCurrencyChoice) => {
    if (choice === 'auto') {
      setMode('auto')
      try {
        localStorage.setItem(AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY, 'auto')
      } catch {
        /* ignore */
      }
      return
    }
    setMode('manual')
    setManualCurrency(choice)
    try {
      localStorage.setItem(AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY, 'manual')
      localStorage.setItem(AUCTION_DISPLAY_CURRENCY_STORAGE_KEY, choice)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function init() {
      let storedMode: AuctionDisplayCurrencyMode = 'auto'
      let storedManual: AuctionDisplayCurrency | null = null
      try {
        storedMode = parseStoredAuctionDisplayCurrencyMode(
          localStorage.getItem(AUCTION_DISPLAY_CURRENCY_MODE_STORAGE_KEY)
        )
        if (storedMode === 'manual') {
          storedManual = parseStoredAuctionDisplayCurrency(
            localStorage.getItem(AUCTION_DISPLAY_CURRENCY_STORAGE_KEY)
          )
        }
      } catch {
        storedMode = 'auto'
        storedManual = null
      }

      if (!cancelled) {
        setMode(storedMode)
        if (storedMode === 'manual' && storedManual) {
          setManualCurrency(storedManual)
        }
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
  }, [])

  return {
    displayCurrency,
    currencyChoice,
    setCurrencyChoice,
    setDisplayCurrency: setCurrencyChoice,
    fx,
    ready,
    currencyMode: mode,
  }
}