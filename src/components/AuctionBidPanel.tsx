'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AuctionBetaActionNotice } from '@/components/auction/AuctionBetaActionNotice'
import { formatAuctionListingMoney, normalizeAuctionListingCurrency } from '@/lib/auction-bid-currency'
import { computeProxyQuickPickAmounts } from '@/lib/auction-proxy-quick-picks'
import { minimumNextBidHuf } from '@/lib/auction-increment'
import { auctionBidUserMessage } from '@/lib/auction-bid-user-message'

type Props = {
  listingId: string
  startPriceHuf: number
  currentPriceHuf: number
  bidIncrementHuf: number | null
  bidCount: number
  currency: string
  isOwnListing: boolean
}

export function AuctionBidPanel({
  listingId,
  startPriceHuf,
  currentPriceHuf,
  bidIncrementHuf,
  bidCount,
  currency,
  isOwnListing,
}: Props) {
  const router = useRouter()
  const listingCurrency = normalizeAuctionListingCurrency(currency)
  const hasBids = bidCount > 0
  const minBid = minimumNextBidHuf(currentPriceHuf, startPriceHuf, hasBids, bidIncrementHuf)

  const [amount, setAmount] = useState(minBid)
  const [maxProxy, setMaxProxy] = useState(() => minBid + computeDefaultProxyPad(minBid))
  const maxProxyTouchedRef = useRef(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const quickPickAmounts = useMemo(
    () =>
      computeProxyQuickPickAmounts({
        startPriceHuf,
        currentPriceHuf,
        bidCount,
        bidIncrementHuf,
      }),
    [startPriceHuf, currentPriceHuf, bidCount, bidIncrementHuf]
  )

  useEffect(() => {
    const nextMin = minimumNextBidHuf(currentPriceHuf, startPriceHuf, hasBids, bidIncrementHuf)
    setAmount((prev) => (prev < nextMin ? nextMin : prev))
    if (!maxProxyTouchedRef.current) {
      setMaxProxy(nextMin + computeDefaultProxyPad(nextMin))
    }
  }, [currentPriceHuf, startPriceHuf, hasBids, bidIncrementHuf])

  const amountLabel =
    listingCurrency === 'HUF' ? 'Licit (Ft)' : `Licit (${listingCurrency})`
  const proxyLabel =
    listingCurrency === 'HUF' ? 'Automatikus max (Ft)' : `Automatikus max (${listingCurrency})`

  async function placeBid() {
    setLoading(true)
    setError('')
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
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  if (isOwnListing) {
    return (
      <div className="rounded-xl border border-[var(--border)] p-4">
        <p className="text-sm text-muted">Ez a saját hirdetésed.</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-[var(--border)] p-4 space-y-4">
      <AuctionBetaActionNotice />
      <MotionBidField
        label={amountLabel}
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
          label={proxyLabel}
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
  value,
  onChange,
  onSubmit,
  loading,
  button,
}: {
  label: string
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