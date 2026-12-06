'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { AuctionBetaActionNotice } from '@/components/auction/AuctionBetaActionNotice'
import { formatAuctionListingMoney, normalizeAuctionListingCurrency } from '@/lib/auction-bid-currency'
import { computeProxyQuickPickAmounts } from '@/lib/auction-proxy-quick-picks'
import type { AuctionListingLivePayload } from '@/lib/auction-listing-live'
import { auctionBidUserMessage } from '@/lib/auction-bid-user-message'

type Props = {
  listingId: string
  live: AuctionListingLivePayload
  isOwnListing: boolean
  viewerUserId: string | null
  onAfterMutation: () => void
}

export function AuctionBidPanel({
  listingId,
  live,
  isOwnListing,
  viewerUserId,
  onAfterMutation,
}: Props) {
  const listingCurrency = normalizeAuctionListingCurrency(live.currency)
  const createdAt = useMemo(() => new Date(live.listingCreatedAt), [live.listingCreatedAt])
  const minBid = live.minimumNextBidHuf
  const stepLabel = live.bidIncrementLabel

  const viewer = live.viewer
  const savedAutoMax = viewer?.autoBidMaxHuf ?? null

  const [amount, setAmount] = useState(minBid)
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
        setError(auctionBidUserMessage(data))
        return
      }
      onAfterMutation()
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
        setError('Add meg az automatikus maximum összegét forintban.')
        return
      }
      const maxAmountHuf = Math.floor(Number(normalized))
      if (!Number.isFinite(maxAmountHuf) || maxAmountHuf < 1) {
        setError('Add meg az automatikus maximum összegét forintban.')
        return
      }

      const res = await fetch(`/api/auction/listings/${listingId}/proxy`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxAmountHuf }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(auctionBidUserMessage(data))
        return
      }
      proxyDraftActiveRef.current = false
      if (typeof data.message === 'string' && data.message.trim()) {
        setSuccess(data.message.trim())
      }
      setProxyInput(String(maxAmountHuf))
      onAfterMutation()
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
        <span className="font-medium text-foreground">{minBid.toLocaleString('hu-HU')} Ft</span>
      </p>
      {viewer?.isLeading && (
        <p className="text-sm text-emerald-700 dark:text-emerald-400">Te vezetsz ezen az aukción.</p>
      )}
      {viewer?.isOutbid && (
        <p className="text-sm text-orange-700 dark:text-orange-400">Túllicitáltak – nem te vagy a vezető.</p>
      )}
      {savedAutoMax != null && (
        <p className="text-sm text-foreground">
          Automatikus maximumod (csak neked látszik):{' '}
          <span className="font-semibold">{savedAutoMax.toLocaleString('hu-HU')} Ft</span>
        </p>
      )}
      <BidField
        label="Kézi licit (Ft)"
        hint={`Minimum: ${minBid.toLocaleString('hu-HU')} Ft`}
        inputMode="numeric"
        value={String(amount)}
        onChange={(text) => {
          const n = Number(text.replace(/\s/g, ''))
          if (text === '' || !Number.isFinite(n)) setAmount(minBid)
          else setAmount(n)
        }}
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
                  proxyDraftActiveRef.current = true
                  setProxyInput(String(pick))
                }}
              >
                {formatAuctionListingMoney(pick, listingCurrency)}
              </button>
            ))}
          </div>
        )}
        <BidField
          label="Automatikus maximum (Ft)"
          hint={`Lépés: ${live.bidIncrementStepHuf.toLocaleString('hu-HU')} Ft · következő licit: ${minBid.toLocaleString('hu-HU')} Ft`}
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
          button="Robot beállítása"
        />
      </div>
      {success && <p className="text-sm text-emerald-700 dark:text-emerald-400">{success}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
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
  loading,
  button,
  inputMode,
}: {
  label: string
  hint?: string
  value: string
  onChange: (text: string) => void
  onFocus?: () => void
  onSubmit: () => void
  loading: boolean
  button: string
  inputMode?: 'numeric' | 'text'
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col text-sm gap-1">
        {label}
        {hint ? <span className="text-xs text-muted font-normal">{hint}</span> : null}
        <input
          type="text"
          inputMode={inputMode ?? 'text'}
          autoComplete="off"
          className="rounded-lg border border-[var(--border)] px-3 py-2 bg-background"
          value={value}
          onFocus={onFocus}
          onChange={(e) => onChange(e.target.value)}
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