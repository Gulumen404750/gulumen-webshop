'use client'

import { useMemo } from 'react'
import { useLocale } from '@/context/LocaleContext'
import { useAuctionDisplayCurrency } from '@/hooks/useAuctionDisplayCurrency'
import {
  formatAuctionDualMoney,
  joinDualMoney,
} from '@/lib/auction-display-currency'
import { FALLBACK_RON_PER_EUR } from '@/lib/auction-fx-rates'
import { FALLBACK_HUF_PER_EUR } from '@/lib/euro-rate'
import { formatDisplayDateTime } from '@/lib/display-money'

type BidRow = {
  amountHuf: number
  createdAt: string | Date
}

export function AuctionListingBidHistory({
  bids,
  listingCurrency,
}: {
  bids: BidRow[]
  listingCurrency: string
}) {
  const { locale, t } = useLocale()
  const { displayCurrency, fx } = useAuctionDisplayCurrency()

  const fxForFormat = fx ?? {
    hufPerEur: FALLBACK_HUF_PER_EUR,
    ronPerEur: FALLBACK_RON_PER_EUR,
    source: 'fallback' as const,
    date: '',
  }

  const rows = useMemo(
    () =>
      bids.map((b, i) => ({
        key: i,
        amount: joinDualMoney(
          formatAuctionDualMoney(b.amountHuf, listingCurrency, displayCurrency, fxForFormat, locale)
        ),
        when: formatDisplayDateTime(b.createdAt, locale),
      })),
    [bids, displayCurrency, fxForFormat, listingCurrency, locale]
  )

  if (bids.length === 0) return null

  return (
    <section className="mt-4">
      <h2 className="font-semibold mb-3">{t('auction.detail.bidHistoryTitle')}</h2>
      <ul className="space-y-2 text-sm text-muted">
        {rows.map((row) => (
          <li key={row.key}>
            {row.amount} – {row.when}
          </li>
        ))}
      </ul>
    </section>
  )
}