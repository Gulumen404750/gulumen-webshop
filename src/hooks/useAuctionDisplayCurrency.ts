'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  AUCTION_DISPLAY_CURRENCY_STORAGE_KEY,
  AUCTION_KNOWN_COUNTRY_STORAGE_KEY,
  defaultAuctionDisplayCurrency,
  parseStoredAuctionDisplayCurrency,
  type AuctionDisplayCurrency,
} from '@/lib/auction-display-currency'
import { fetchAuctionFxRates, type AuctionFxRates } from '@/lib/auction-fx-rates'

export function useAuctionDisplayCurrency() {
  const [displayCurrency, setDisplayCurrencyState] = useState<AuctionDisplayCurrency>('HUF')
  const [fx, setFx] = useState<AuctionFxRates | null>(null)
  const [ready, setReady] = useState(false)

  const setDisplayCurrency = useCallback((next: AuctionDisplayCurrency) => {
    setDisplayCurrencyState(next)
    try {
      localStorage.setItem(AUCTION_DISPLAY_CURRENCY_STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function init() {
      let stored: AuctionDisplayCurrency | null = null
      try {
        stored = parseStoredAuctionDisplayCurrency(
          localStorage.getItem(AUCTION_DISPLAY_CURRENCY_STORAGE_KEY)
        )
      } catch {
        stored = null
      }

      if (stored) {
        if (!cancelled) setDisplayCurrencyState(stored)
      } else {
        let country: string | null = null
        try {
          country = localStorage.getItem(AUCTION_KNOWN_COUNTRY_STORAGE_KEY)
        } catch {
          country = null
        }
        if (!country) {
          try {
            const res = await fetch('/api/geo/country', { cache: 'no-store' })
            if (res.ok) {
              const data = (await res.json()) as { countryCode?: string | null }
              country = data.countryCode ?? null
              if (country) {
                localStorage.setItem(AUCTION_KNOWN_COUNTRY_STORAGE_KEY, country)
              }
            }
          } catch {
            /* ignore */
          }
        }
        if (!cancelled) {
          setDisplayCurrencyState(defaultAuctionDisplayCurrency(country))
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

  return { displayCurrency, setDisplayCurrency, fx, ready }
}