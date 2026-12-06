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
import { parseAuctionShippingOptions } from '@/lib/shipping/auction-shipping-options'
import { summarizeOfferedDeliveryFees } from '@/lib/shipping/marketplace-shipping-catalog'

export function AuctionListingShippingSummary({
  shippingOptions,
  listingCurrency = 'HUF',
}: {
  shippingOptions: unknown | null
  listingCurrency?: string
}) {
  const { locale, t } = useLocale()
  const { displayCurrency, fx } = useAuctionDisplayCurrency()

  const fxForFormat = fx ?? {
    hufPerEur: FALLBACK_HUF_PER_EUR,
    ronPerEur: FALLBACK_RON_PER_EUR,
    source: 'fallback' as const,
    date: '',
  }

  const formatFee = useMemo(
    () => (feeHuf: number) =>
      joinDualMoney(
        formatAuctionDualMoney(feeHuf, listingCurrency, displayCurrency, fxForFormat, locale)
      ),
    [displayCurrency, fxForFormat, listingCurrency, locale]
  )

  const opts = parseAuctionShippingOptions(shippingOptions)
  const offered = opts.offeredDeliveryMethods

  if (offered?.length) {
    const lines = summarizeOfferedDeliveryFees(offered)
    return (
      <section className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 space-y-2 text-sm">
        <h2 className="font-semibold text-foreground">{t('auction.detail.shipping.title')}</h2>
        <p className="text-muted text-xs">{t('auction.detail.shipping.buyerPaysNote')}</p>
        {lines.length > 0 ? (
          <ul className="space-y-1">
            {lines.map((line) => (
              <li key={line.label} className="flex justify-between gap-4">
                <span>{line.label}</span>
                <span className="font-medium tabular-nums">{formatFee(line.feeHuf)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted text-xs">{t('auction.detail.shipping.methodsUnavailable')}</p>
        )}
        {opts.note?.trim() && <p className="text-foreground whitespace-pre-wrap pt-1">{opts.note.trim()}</p>}
      </section>
    )
  }

  const note = opts.note?.trim()
  if (!opts.sellerOffersFreeShipping && !note) return null

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 space-y-2 text-sm">
      <h2 className="font-semibold text-foreground">{t('auction.detail.shipping.title')}</h2>
      {opts.sellerOffersFreeShipping && (
        <p className="text-green-700 dark:text-green-400 font-medium">
          {t('auction.detail.shipping.freeShipping')}
        </p>
      )}
      {!opts.sellerOffersFreeShipping && (
        <p className="text-muted text-xs">{t('auction.detail.shipping.shopThresholdNote')}</p>
      )}
      {note && <p className="text-foreground whitespace-pre-wrap">{note}</p>}
    </section>
  )
}