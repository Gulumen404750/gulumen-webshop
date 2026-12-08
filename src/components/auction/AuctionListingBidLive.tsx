'use client'

import { useCallback, useMemo } from 'react'
import { AuctionBidPanel } from '@/components/AuctionBidPanel'
import { useAuctionListingLive } from '@/components/auction/AuctionListingLiveProvider'
import { useAuctionDisplayCurrency } from '@/hooks/useAuctionDisplayCurrency'
import { useLocale } from '@/context/LocaleContext'
import { formatAuctionListingMoney } from '@/lib/auction-bid-currency'
import {
  formatAuctionDualMoney,
  joinDualMoney,
  type AuctionDisplayCurrency,
  type AuctionDisplayCurrencyChoice,
} from '@/lib/auction-display-currency'
import { FALLBACK_RON_PER_EUR } from '@/lib/auction-fx-rates'
import { FALLBACK_HUF_PER_EUR } from '@/lib/euro-rate'
import { formatDisplayDateTime } from '@/lib/display-money'

type Props = {
  isOwnListing: boolean
  viewerUserId: string | null
}

export function AuctionListingBidLive({
  isOwnListing,
  viewerUserId,
}: Props) {
  const { live, connected, refresh } = useAuctionListingLive()
  const { locale, t } = useLocale()
  const { displayCurrency, currencyChoice, setCurrencyChoice, fx, ready } =
    useAuctionDisplayCurrency()

  const fxForFormat = fx ?? {
    hufPerEur: FALLBACK_HUF_PER_EUR,
    ronPerEur: FALLBACK_RON_PER_EUR,
    source: 'fallback' as const,
    date: '',
  }

  const money = useCallback(
    (amountMinor: number) =>
      formatAuctionDualMoney(amountMinor, live.currency, displayCurrency, fxForFormat, locale),
    [live.currency, displayCurrency, fxForFormat, locale]
  )

  const displayPrice = useMemo(
    () => money(live.displayPriceHuf),
    [live.displayPriceHuf, money]
  )
  const displayMin = useMemo(
    () => money(live.minimumNextBidHuf),
    [live.minimumNextBidHuf, money]
  )

  const incrementValue = useMemo(() => {
    const stepDual = money(live.bidIncrementStepHuf)
    const base = joinDualMoney(stepDual)
    if (live.incrementPolicy === 'percent') {
      const minListing = formatAuctionListingMoney(250, live.currency)
      return `${base} (${t('auction.bid.incrementPercent', { min: minListing })})`
    }
    return base
  }, [live.bidIncrementStepHuf, live.currency, live.incrementPolicy, money, t])

  const endsLabel = useMemo(
    () => formatDisplayDateTime(live.endsAt, locale),
    [live.endsAt, locale]
  )

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <p className="text-xs text-muted">{t('auction.detail.currencyHint')}</p>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted">{t('auction.detail.displayLabel')}</span>
          <select
            className="rounded-lg border border-[var(--border)] bg-background px-2 py-1"
            value={currencyChoice}
            disabled={!ready}
            onChange={(e) => {
              const v = e.target.value as AuctionDisplayCurrencyChoice
              setCurrencyChoice(v === 'auto' ? 'auto' : (v as AuctionDisplayCurrency))
            }}
          >
            <option value="auto">{t('auction.detail.displayAuto')}</option>
            <option value="HUF">HUF</option>
            <option value="EUR">EUR</option>
            <option value="RON">RON</option>
          </select>
        </label>
      </div>
      {!connected && (
        <p className="text-sm text-amber-700 dark:text-amber-400" role="status">
          {t('auction.detail.connectionLost')}
        </p>
      )}
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <Stat label={t('auction.detail.statCurrentPrice')} value={joinDualMoney(displayPrice)} />
        <Stat label={t('auction.detail.statMinBid')} value={joinDualMoney(displayMin)} />
        <Stat label={t('auction.detail.statBidStep')} value={incrementValue} />
        <Stat label={t('auction.detail.statEnds')} value={endsLabel} />
        <Stat label={t('auction.detail.statBidCount')} value={String(live.bidCount)} />
      </dl>
      <AuctionBidPanel
        listingId={live.listingId}
        live={live}
        isOwnListing={isOwnListing}
        viewerUserId={viewerUserId}
        onAfterMutation={refresh}
        displayCurrency={displayCurrency}
        fx={fxForFormat}
      />
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </>
  )
}