'use client'

import { useVisitorDisplayCurrency } from '@/context/DisplayCurrencyContext'
import type { AuctionDisplayCurrencyChoice } from '@/lib/auction-display-currency'

/** Aukció és webshop ugyanazt a megjegyzett pénznemet használja. A nyelv nem vált pénznemet. */
export function useAuctionDisplayCurrency() {
  const { displayCurrency, choice, setChoice, fx, ready } = useVisitorDisplayCurrency()
  const currencyChoice: AuctionDisplayCurrencyChoice = choice
  return {
    displayCurrency,
    currencyChoice,
    setCurrencyChoice: setChoice,
    setDisplayCurrency: setChoice,
    fx,
    ready,
    currencyMode: choice === 'auto' ? ('auto' as const) : ('manual' as const),
  }
}
