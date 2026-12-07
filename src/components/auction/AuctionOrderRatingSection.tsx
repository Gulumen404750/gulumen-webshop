'use client'

import { useState } from 'react'
import {
  canConfirmAuctionReceipt,
  evaluateAuctionRatingEligibility,
} from '@/lib/auction-rating-eligibility'

type OrderRow = {
  id: string
  status: string
  buyerUserId: string
  buyerConfirmedReceiptAt: string | null
  sellerRating: { id: string } | null
  listing: { id: string; sellerProfileId: string; seller: { userId: string } }
}

export function AuctionOrderRatingSection({
  order,
  viewerUserId,
  onUpdated,
}: {
  order: OrderRow
  viewerUserId: string
  onUpdated: () => void
}) {
  const [stars, setStars] = useState(5)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(Boolean(order.sellerRating))

  const receiptAt = order.buyerConfirmedReceiptAt
    ? new Date(order.buyerConfirmedReceiptAt)
    : null
  const gate = evaluateAuctionRatingEligibility(
    {
      status: order.status,
      buyerConfirmedReceiptAt: receiptAt,
      buyerUserId: order.buyerUserId,
      sellerRating: order.sellerRating,
      listing: { seller: { userId: order.listing.seller.userId } },
    },
    viewerUserId
  )

  const canConfirm = canConfirmAuctionReceipt(
    {
      status: order.status,
      buyerUserId: order.buyerUserId,
      buyerConfirmedReceiptAt: receiptAt,
    },
    viewerUserId
  )

  async function confirmReceipt() {
    setBusy(true)
    try {
      const res = await fetch(`/api/me/auction/orders/${order.id}/confirm-receipt`, { method: 'POST' })
      if (res.ok) onUpdated()
    } finally {
      setBusy(false)
    }
  }

  async function submitRating(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const res = await fetch('/api/me/auction/ratings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auctionOrderId: order.id, stars, comment }),
      })
      if (res.ok) {
        setDone(true)
        onUpdated()
      }
    } finally {
      setBusy(false)
    }
  }

  if (order.status !== 'paid' && order.status !== 'cancelled' && order.status !== 'refunded') {
    return null
  }

  return (
    <div className="space-y-3 border-t border-[var(--border)] pt-3">
      {canConfirm && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void confirmReceipt()}
          className="rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-medium"
        >
          Csomag átvétele megtörtént
        </button>
      )}
      {!done && gate.ok && (
        <form onSubmit={submitRating} className="space-y-2">
          <p className="text-sm font-semibold">Eladó értékelése</p>
          <select
            value={stars}
            onChange={(e) => setStars(Number(e.target.value))}
            className="rounded border px-2 py-1 text-sm"
            aria-label="Csillag értékelés"
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} csillag
              </option>
            ))}
          </select>
          <textarea
            placeholder="Vélemény (opcionális)"
            className="w-full rounded border px-2 py-1 text-sm min-h-[72px]"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-medium text-white"
          >
            Értékelés küldése
          </button>
        </form>
      )}
      {done && <p className="text-sm text-green-700">Köszönjük az értékelést!</p>}
    </div>
  )
}