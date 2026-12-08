'use client'

import { useMemo } from 'react'
import { useEuroRate } from '@/context/EuroRateContext'
import { useVisitorDisplayCurrency } from '@/context/DisplayCurrencyContext'
import { useLocale } from '@/context/LocaleContext'
import { FALLBACK_RON_PER_EUR } from '@/lib/auction-fx-rates'
import {
  formatHufLabel,
  formatShopDisplayPrice,
  pointsCopyVars,
  type PointsCopyVars,
} from '@/lib/display-money'

export function useDisplayMoney() {
  const { locale } = useLocale()
  const { rate, hufToEur, formatEur } = useEuroRate()
  const { displayCurrency, fx, rateReliable } = useVisitorDisplayCurrency()

  const copy: PointsCopyVars = useMemo(() => pointsCopyVars(locale, rate), [locale, rate])

  const money = useMemo(
    () => (huf: number) =>
      formatShopDisplayPrice({
        huf,
        currency: displayCurrency,
        locale,
        hufPerEur: fx?.hufPerEur ?? rate,
        ronPerEur: fx?.ronPerEur ?? FALLBACK_RON_PER_EUR,
        rateReliable,
      }).primary,
    [displayCurrency, fx, locale, rate, rateReliable]
  )

  return {
    locale,
    rate,
    money,
    copy,
    hufToEur,
    formatEur,
    displayCurrency,
    rateReliable,
    originalHuf: (huf: number) => formatHufLabel(huf, locale),
  }
}
