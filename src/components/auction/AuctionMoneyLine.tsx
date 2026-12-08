'use client'

import { useAuctionDisplayCurrency } from '@/hooks/useAuctionDisplayCurrency'
import { useLocale } from '@/context/LocaleContext'
import { formatAuctionDualMoney } from '@/lib/auction-display-currency'
import { FALLBACK_RON_PER_EUR } from '@/lib/auction-fx-rates'
import { FALLBACK_HUF_PER_EUR } from '@/lib/euro-rate'

type Props = {
  amountMinor: number
  currency?: string | null
  className?: string
}

/** Helyi összeg elöl, tájékoztató jelöléssel. Az eredeti összeg és pénznem utána marad. */
export function AuctionMoneyLine({ amountMinor, currency = 'HUF', className }: Props) {
  const { locale } = useLocale()
  const { displayCurrency, fx } = useAuctionDisplayCurrency()
  const fxForFormat = fx ?? {
    hufPerEur: FALLBACK_HUF_PER_EUR,
    ronPerEur: FALLBACK_RON_PER_EUR,
    source: 'fallback' as const,
    date: '',
  }
  const dual = formatAuctionDualMoney(
    amountMinor,
    currency || 'HUF',
    displayCurrency,
    fxForFormat,
    locale
  )
  if (!dual.informative) {
    return <span className={className}>{dual.listing}</span>
  }
  return (
    <span className={className}>
      <span>≈ {dual.informative}</span>
      <span className="text-muted font-medium"> · {dual.listing}</span>
    </span>
  )
}
