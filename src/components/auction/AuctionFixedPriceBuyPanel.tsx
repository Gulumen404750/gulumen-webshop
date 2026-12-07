'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AuctionBetaActionNotice } from '@/components/auction/AuctionBetaActionNotice'
import { useAuctionTermsRetry } from '@/context/AuctionTermsContext'

export function AuctionFixedPriceBuyPanel({
  listingId,
  priceHuf,
  status,
}: {
  listingId: string
  priceHuf: number
  status: string
}) {
  const router = useRouter()
  const retryOnTerms = useAuctionTermsRetry()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  async function purchase() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/auction/listings/${listingId}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': crypto.randomUUID(),
        },
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        if (await retryOnTerms(res, data, purchase)) return
        setError(data.code ?? data.error ?? 'purchase_failed')
        return
      }
      setDone(true)
      router.refresh()
    } finally {
      setLoading(false)
    }
  }

  if (status !== 'active') {
    return <p className="text-sm text-muted">Ez a hirdetés már nem elérhető.</p>
  }

  return (
    <div className="rounded-xl border border-[var(--border)] p-4 space-y-3">
      <AuctionBetaActionNotice />
      <p className="text-2xl font-bold text-foreground">{priceHuf.toLocaleString('hu-HU')} Ft</p>
      <button
        type="button"
        disabled={loading || done}
        onClick={purchase}
        className="w-full rounded-xl bg-violet-600 py-3 text-white font-semibold disabled:opacity-60"
      >
        {done ? 'Megvásárlás elindítva' : loading ? 'Folyamatban…' : 'Megveszem'}
      </button>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}