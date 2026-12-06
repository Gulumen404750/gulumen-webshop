'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AuctionBetaActionNotice } from '@/components/auction/AuctionBetaActionNotice'
import { formatAuctionListingMoney, normalizeAuctionListingCurrency } from '@/lib/auction-bid-currency'
import { computeProxyQuickPickAmounts } from '@/lib/auction-proxy-quick-picks'
import {
  formatBidIncrementLabelHuf,
  minimumNextBidHuf,
  snapshotAuctionBidRules,
} from '@/lib/auction-increment'
import { auctionBidUserMessage } from '@/lib/auction-bid-user-message'

type Props = {
  listingId: string
  startPriceHuf: number
  currentPriceHuf: number
  bidIncrementHuf: number | null
  listingCreatedAt: string
  bidCount: number
  currency: string
  isOwnListing: boolean
  viewerUserId: string | null
  highBidderUserId: string | null
  viewerAutoBidMaxHuf: number | null
}

export function AuctionBidPanel({
  listingId,
  startPriceHuf,
  currentPriceHuf,
  bidIncrementHuf,
  listingCreatedAt,
  bidCount,
  currency,
  isOwnListing,
  viewerUserId,
  highBidderUserId,
  viewerAutoBidMaxHuf,
}: Props) {
  const router = useRouter()
  const listingCurrency = normalizeAuctionListingCurrency(currency)
  const hasBids = bidCount > 0
  const createdAt = useMemo(() => new Date(listingCreatedAt), [listingCreatedAt])

  const bidRules = useMemo(
    () =>
      snapshotAuctionBidRules({
        startPriceHuf,
        currentPriceHuf,
        hasBids,
        bidIncrementHuf,
        listingCreatedAt: createdAt,
      }),
    [startPriceHuf, currentPriceHuf, hasBids, bidIncrementHuf, createdAt]
  )

  const minBid = bidRules.minimumNextBidHuf
  const stepLabel = formatBidIncrementLabelHuf(bidRules, bidIncrementHuf)

  const [amount, setAmount] = useState(minBid)
  const [maxProxy, setMaxProxy] = useState(() =>
    viewerAutoBidMaxHuf != null ? viewerAutoBidMaxHuf : minBid + computeDefaultProxyPad(minBid)
  )
  const maxProxyTouchedRef = useRef(viewerAutoBidMaxHuf != null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  const isLeading = Boolean(viewerUserId && highBidderUserId === viewerUserId)

  const quickPickAmounts = useMemo(
    () =>
      computeProxyQuickPickAmounts({
        startPriceHuf,
        currentPriceHuf,
        bidCount,
        bidIncrementHuf,
        listingCreatedAt: createdAt,
      }),
    [startPriceHuf, currentPriceHuf, bidCount, bidIncrementHuf, createdAt]
  )

  useEffect(() => {
    if (viewerAutoBidMaxHuf != null) {
      setMaxProxy(viewerAutoBidMaxHuf)
      maxProxyTouchedRef.current = true
    }
  }, [viewerAutoBidMaxHuf])

  useEffect(() => {
    setAmount((prev) => (prev < minBid ? minBid : prev))
    if (!maxProxyTouchedRef.current) {
      setMaxProxy(minBid + computeDefaultProxyPad(minBid))
    }
  }, [minBid])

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
        setError(auctionBidUserMessage(data))
        return
      }
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  async function saveProxy() {
    setLoading(true)
    setError('')
    setSuccess('')
    try {
      const res = await fetch(`/api/auction/listings/${listingId}/proxy`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxAmountHuf: maxProxy }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(auctionBidUserMessage(data))
        return
      }
      if (typeof data.message === 'string' && data.message.trim()) {
        setSuccess(data.message.trim())
      }
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  if (isOwnListing) {
    return (
      <div className="rounded-xl border border-[var(--border)] p-4">
        <p className="text-sm text-muted">Ez a saját hirdetésed. Saját hirdetésre nem licitálhatsz.</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-[var(--border)] p-4 space-y-4">
      <AuctionBetaActionNotice />
      <p className="text-sm text-muted">
        Licitlépcső: <span className="font-medium text-foreground">{stepLabel}</span>
        {' · '}
        Következő megengedett licit:{' '}
        <span className="font-medium text-foreground">
          {minBid.toLocaleString('hu-HU')} Ft
        </span>
      </p>
      {isLeading && (
        <p className="text-sm text-emerald-700 dark:text-emerald-400">Te vezetsz ezen az aukción.</p>
      )}
      {viewerAutoBidMaxHuf != null && (
        <p className="text-sm text-foreground">
          Automatikus maximumod (csak neked látszik):{' '}
          <span className="font-semibold">
            {viewerAutoBidMaxHuf.toLocaleString('hu-HU')} Ft
          </span>
        </p>
      )}
      <MotionBidField
        label="Kézi licit (Ft)"
        hint={`Minimum: ${minBid.toLocaleString('hu-HU')} Ft`}
        value={amount}
        onChange={setAmount}
        onSubmit={placeBid}
        loading={loading}
        button="Licitálok"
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
                  maxProxyTouchedRef.current = true
                  setMaxProxy(pick)
                }}
              >
                {formatAuctionListingMoney(pick, listingCurrency)}
              </button>
            ))}
          </div>
        )}
        <MotionBidField
          label="Automatikus maximum (Ft)"
          hint={`Lépés: ${bidRules.bidIncrementHuf.toLocaleString('hu-HU')} Ft · következő licit: ${minBid.toLocaleString('hu-HU')} Ft`}
          value={maxProxy}
          onChange={(v) => {
            maxProxyTouchedRef.current = true
            setMaxProxy(v)
          }}
          onSubmit={saveProxy}
          loading={loading}
          button="Robot beállítása"
        />
      </div>
      {success && <p className="text-sm text-emerald-700 dark:text-emerald-400">{success}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}

function computeDefaultProxyPad(minBid: number): number {
  if (minBid < 5_000) return 500
  if (minBid < 20_000) return 1_000
  return 2_500
}

function MotionBidField({
  label,
  hint,
  value,
  onChange,
  onSubmit,
  loading,
  button,
}: {
  label: string
  hint?: string
  value: number
  onChange: (n: number) => void
  onSubmit: () => void
  loading: boolean
  button: string
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col text-sm gap-1">
        {label}
        {hint ? <span className="text-xs text-muted font-normal">{hint}</span> : null}
        <input
          type="number"
          className="rounded-lg border border-[var(--border)] px-3 py-2 bg-background"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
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
  )
}