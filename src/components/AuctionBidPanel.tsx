'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AuctionBetaActionNotice } from '@/components/auction/AuctionBetaActionNotice'

type Props = {
  listingId: string
  currentPriceHuf: number
}

export function AuctionBidPanel({ listingId, currentPriceHuf }: Props) {
  const router = useRouter()
  const [amount, setAmount] = useState(currentPriceHuf + 100)
  const [maxProxy, setMaxProxy] = useState(currentPriceHuf + 500)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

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
        setError(data.code ?? 'bid_failed')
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
        setError(data.code ?? 'proxy_failed')
        return
      }
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-xl border border-[var(--border)] p-4 space-y-4">
      <AuctionBetaActionNotice />
      <MotionBidField
        label="Licit (Ft)"
        value={amount}
        onChange={setAmount}
        onSubmit={placeBid}
        loading={loading}
        button="Licitálok"
      />
      <MotionBidField
        label="Automatikus max (Ft)"
        value={maxProxy}
        onChange={setMaxProxy}
        onSubmit={saveProxy}
        loading={loading}
        button="Robot beállítása"
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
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