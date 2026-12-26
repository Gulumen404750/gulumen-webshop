'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AuctionBetaActionNotice } from '@/components/auction/AuctionBetaActionNotice'
import { normalizeAuctionListingCurrency } from '@/lib/auction-bid-currency'
import { computeProxyQuickPickAmounts } from '@/lib/auction-proxy-quick-picks'
import type { AuctionListingLivePayload } from '@/lib/auction-listing-live'
import { auctionBidUserMessage } from '@/lib/auction-bid-user-message'
import { stepAuctionBidAmount } from '@/lib/auction-bid-step'
import {
  formatAuctionDualMoney,
  joinDualMoney,
  type AuctionDisplayCurrency,
} from '@/lib/auction-display-currency'
import type { AuctionFxRates } from '@/lib/auction-fx-rates'
import { useLocale } from '@/context/LocaleContext'

type Props = {
  listingId: string
  live: AuctionListingLivePayload
  isOwnListing: boolean
  viewerUserId: string | null
  onAfterMutation: () => void
  displayCurrency: AuctionDisplayCurrency
  fx: AuctionFxRates
}

export function AuctionBidPanel({
  listingId,
  live,
  isOwnListing,
  onAfterMutation,
  displayCurrency,
  fx,
}: Props) {
  const { locale, t } = useLocale()
  const listingCurrency = normalizeAuctionListingCurrency(live.currency)
  const createdAt = useMemo(() => new Date(live.listingCreatedAt), [live.listingCreatedAt])
  const minBid = live.minimumNextBidHuf
  const bidStep = live.bidIncrementStepHuf
  const stepLabel = live.bidIncrementLabel

  const viewer = live.viewer
  const savedAutoMax = viewer?.autoBidMaxHuf ?? null

  const money = useMemo(
    () => (amountMinor: number) =>
      formatAuctionDualMoney(amountMinor, live.currency, displayCurrency, fx, locale),
    [live.currency, displayCurrency, fx, locale]
  )

  const minBidLabels = useMemo(() => money(minBid), [money, minBid])
  const stepDual = useMemo(() => money(bidStep), [money, bidStep])

  const [amount, setAmount] = useState(minBid)
  const amountLabels = useMemo(() => money(Math.floor(amount)), [money, amount])
  const [proxyInput, setProxyInput] = useState(() => defaultProxyText(minBid, savedAutoMax))
  const proxyDraftActiveRef = useRef(false)
  const lastLiveVersionRef = useRef(live.version)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const quickPickAmounts = useMemo(
    () =>
      computeProxyQuickPickAmounts({
        startPriceHuf: live.startPriceHuf,
        currentPriceHuf: live.currentPriceHuf,
        bidCount: live.bidCount,
        bidIncrementHuf: live.bidIncrementHuf,
        listingCreatedAt: createdAt,
      }),
    [
      live.startPriceHuf,
      live.currentPriceHuf,
      live.bidCount,
      live.bidIncrementHuf,
      createdAt,
    ]
  )

  const currencyWord = listingCurrencyWord(t, listingCurrency)

  useEffect(() => {
    if (live.version === lastLiveVersionRef.current) return
    lastLiveVersionRef.current = live.version
    setAmount((prev) => (prev < minBid ? minBid : prev))
    if (!proxyDraftActiveRef.current) {
      setProxyInput(defaultProxyText(minBid, savedAutoMax))
    }
  }, [live.version, minBid, savedAutoMax])

  useEffect(() => {
    setAmount((prev) => (prev < minBid ? minBid : prev))
  }, [minBid])

  useEffect(() => {
    if (proxyDraftActiveRef.current) return
    if (savedAutoMax != null) {
      setProxyInput(String(savedAutoMax))
    }
  }, [savedAutoMax])

  async function placeBid() {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const res = await fetch(`/api/auction/listings/${listingId}/bids`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
        body: JSON.stringify({ amountHuf: amount }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(auctionBidUserMessage(data, t))
        return
      }
      onAfterMutation()
    } catch {
      setError(auctionBidUserMessage({ code: 'bid_failed' }, t))
    } finally {
      setLoading(false)
    }
  }

  async function saveProxy() {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const normalized = proxyInput.replace(/\s/g, '').replace(',', '.')
      if (!normalized) {
        setError(t('auction.bid.proxyAmountRequired', { currencyWord }))
        return
      }
      const maxAmountHuf = Math.floor(Number(normalized))
      if (!Number.isFinite(maxAmountHuf) || maxAmountHuf < 1) {
        setError(t('auction.bid.proxyAmountRequired', { currencyWord }))
        return
      }

      const res = await fetch(`/api/auction/listings/${listingId}/proxy`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxAmountHuf }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(auctionBidUserMessage(data, t))
        return
      }
      proxyDraftActiveRef.current = false
      setSuccess(t('auction.bid.proxySaved'))
      setProxyInput(String(maxAmountHuf))
      onAfterMutation()
    } catch {
      setError(auctionBidUserMessage({ code: 'proxy_failed' }, t))
    } finally {
      setLoading(false)
    }
  }

  function applyBidStep(direction: 1 | -1) {
    setAmount((prev) => stepAuctionBidAmount(prev, direction, minBid, bidStep))
  }

  if (isOwnListing) {
    return (
      <div className="rounded-xl border border-[var(--border)] p-4">
        <p className="text-sm text-muted">{t('auction.bid.ownListing')}</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-[var(--border)] p-4 space-y-4">
      <AuctionBetaActionNotice />
      <p className="text-sm text-muted">
        {t('auction.bid.stepIntro')}{' '}
        <span className="font-medium text-foreground">
          {stepDual.informative ? `≈ ${stepDual.informative} · ` : ''}
          {stepLabel}
        </span>
        {' · '}
        {t('auction.bid.nextAllowed')}{' '}
        <span className="font-medium text-foreground">{joinDualMoney(minBidLabels)}</span>
      </p>
      {viewer?.isLeading && (
        <p className="text-sm text-emerald-700 dark:text-emerald-400">{t('auction.bid.leading')}</p>
      )}
      {viewer?.isOutbid && (
        <p className="text-sm text-orange-700 dark:text-orange-400">{t('auction.bid.outbid')}</p>
      )}
      {savedAutoMax != null && (
        <p className="text-sm text-foreground">
          {t('auction.bid.autoMaxVisible')}{' '}
          <span className="font-semibold">{joinDualMoney(money(savedAutoMax))}</span>
        </p>
      )}
      <BidField
        label={t('auction.bid.manualBidLabel', { currency: listingCurrency })}
        hint={t('auction.bid.minimumHint', { amount: joinDualMoney(minBidLabels) })}
        inputMode="numeric"
        numeric
        min={minBid}
        step={bidStep}
        value={String(amount)}
        onChange={(text) => {
          const n = Number(text.replace(/\s/g, ''))
          if (text === '' || !Number.isFinite(n)) setAmount(minBid)
          else setAmount(n)
        }}
        onStep={(direction) => applyBidStep(direction)}
        onSubmit={placeBid}
        loading={loading}
        button={t('auction.bid.manualBidButton')}
        submitHint={t('auction.bid.submitBidHint', {
          currency: listingCurrency,
          amount: amountLabels.listing,
        })}
      />
      <div className="space-y-2">
        {quickPickAmounts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {quickPickAmounts.map((pick) => (
              <button
                key={pick}
                type="button"
                disabled={loading}
                className="rounded-lg border border-violet-500/35 bg-violet-500/10 px-3 py-1.5 text-sm font-medium text-foreground hover:border-violet-500/60 disabled:opacity-50"
                onClick={() => {
                  proxyDraftActiveRef.current = true
                  setProxyInput(String(pick))
                }}
              >
                {joinDualMoney(money(pick))}
              </button>
            ))}
          </div>
        )}
        <BidField
          label={t('auction.bid.proxyLabel', { currency: listingCurrency })}
          hint={t('auction.bid.proxyStepHint', {
            step: joinDualMoney(stepDual),
            min: joinDualMoney(minBidLabels),
          })}
          inputMode="numeric"
          value={proxyInput}
          onFocus={() => {
            proxyDraftActiveRef.current = true
          }}
          onChange={(text) => {
            proxyDraftActiveRef.current = true
            setProxyInput(text)
          }}
          onSubmit={saveProxy}
          loading={loading}
          button={t('auction.bid.proxyButton')}
          submitHint={t('auction.bid.submitProxyHint', { currency: listingCurrency })}
        />
      </div>
      {success && <p className="text-sm text-emerald-700 dark:text-emerald-400">{success}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

function listingCurrencyWord(
  t: (key: string, params?: Record<string, string | number>) => string,
  currency: string
): string {
  if (currency === 'HUF') return t('auction.bid.currencyWord.HUF')
  if (currency === 'EUR') return t('auction.bid.currencyWord.EUR')
  if (currency === 'RON') return t('auction.bid.currencyWord.RON')
  return t('auction.bid.currencyWord.other', { currency })
}

function defaultProxyText(minBid: number, savedAutoMax: number | null): string {
  if (savedAutoMax != null) return String(savedAutoMax)
  return String(minBid + computeDefaultProxyPad(minBid))
}

function computeDefaultProxyPad(minBid: number): number {
  if (minBid < 5_000) return 500
  if (minBid < 20_000) return 1_000
  return 2_500
}

function BidField({
  label,
  hint,
  value,
  onChange,
  onFocus,
  onSubmit,
  onStep,
  loading,
  button,
  submitHint,
  inputMode,
  numeric,
  min,
  step,
}: {
  label: string
  hint?: string
  value: string
  onChange: (text: string) => void
  onFocus?: () => void
  onSubmit: () => void
  onStep?: (direction: 1 | -1) => void
  loading: boolean
  button: string
  submitHint?: string
  inputMode?: 'numeric' | 'text'
  numeric?: boolean
  min?: number
  step?: number
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const el = inputRef.current
    if (!el || !numeric || !onStep) return
    const onWheel = (e: WheelEvent) => {
      if (document.activeElement !== el) return
      e.preventDefault()
      onStep(e.deltaY < 0 ? 1 : -1)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [numeric, onStep])

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col text-sm gap-1">
          {label}
          {hint ? <span className="text-xs text-muted font-normal">{hint}</span> : null}
          <input
            ref={inputRef}
            type={numeric ? 'number' : 'text'}
            inputMode={inputMode ?? 'text'}
            autoComplete="off"
            className="rounded-lg border border-[var(--border)] px-3 py-2 bg-background"
            value={value}
            min={numeric ? min : undefined}
            step={numeric ? step : undefined}
            onFocus={onFocus}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (!onStep) return
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                onStep(1)
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                onStep(-1)
              }
            }}
          />
        </label>
        <button
          type="button"
          disabled={loading}
          onClick={onSubmit}
          className="px-4 py-2 rounded-lg bg-accent text-white font-medium disabled:opacity-50"
        >
          {button}
        </button>
      </div>
      {submitHint ? <p className="text-xs text-muted">{submitHint}</p> : null}
    </div>
  )
}