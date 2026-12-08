'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  canConfirmAuctionReceipt,
  evaluateAuctionRatingEligibility,
} from '@/lib/auction-rating-eligibility'
import { RECEIPT_PAYOUT_CONFIRM, sellerPayoutBuyerNotice } from '@/lib/auction-receipt-payout'

type OrderRow = {
  id: string
  status: string
  buyerUserId: string
  deliveredAt?: string | null
  receiptDeadlineAt?: string | null
  receiptDecision?: string | null
  payoutStatus?: string | null
  buyerConfirmedReceiptAt: string | null
  sellerRating: { id: string } | null
  listing: { id: string; sellerProfileId: string; seller: { userId: string } }
}

export function AuctionOrderRatingSection({
  order,
  viewerUserId,
  simulatedDelivery = false,
  onUpdated,
}: {
  order: OrderRow
  viewerUserId: string
  simulatedDelivery?: boolean
  onUpdated: () => void
}) {
  const [stars, setStars] = useState(5)
  const [comment, setComment] = useState('')
  const [problemNote, setProblemNote] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(Boolean(order.sellerRating))
  const [message, setMessage] = useState('')

  const receiptAt = order.buyerConfirmedReceiptAt
    ? new Date(order.buyerConfirmedReceiptAt)
    : null
  const deliveredAt = order.deliveredAt ? new Date(order.deliveredAt) : null
  const gate = evaluateAuctionRatingEligibility(
    {
      status: order.status,
      deliveredAt,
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
      deliveredAt,
      receiptDecision: order.receiptDecision ?? null,
      buyerConfirmedReceiptAt: receiptAt,
    },
    viewerUserId
  )
  const deadlineLabel = order.receiptDeadlineAt
    ? new Intl.DateTimeFormat('hu-HU', {
        timeZone: 'Europe/Budapest',
        dateStyle: 'long',
        timeStyle: 'short',
      }).format(new Date(order.receiptDeadlineAt)) + ' (Európa/Budapest)'
    : null

  useEffect(() => {
    if (!confirmOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setConfirmOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [confirmOpen])

  async function post(path: string, body?: unknown) {
    setBusy(true)
    setMessage('')
    try {
      const res = await fetch(path, {
        method: 'POST',
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      })
      if (res.ok) onUpdated()
      else setMessage('A művelet nem sikerült.')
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
      {simulatedDelivery && order.status === 'paid' && !deliveredAt && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void post(`/api/me/auction/orders/${order.id}/simulate-delivery`)}
          className="rounded-lg border border-dashed border-[var(--border)] px-3 py-2 text-sm"
        >
          Próba: kézbesítés igazolása
        </button>
      )}
      {deliveredAt && deadlineLabel && !order.receiptDecision && (
        <p className="text-sm text-foreground">
          Átvétel határideje: {deadlineLabel}. Ha addig nem jelzel, a rendelés automatikusan lezárul.
          Igazolt kézbesítés nélkül automatikus kifizetés nincs.
        </p>
      )}
      {canConfirm && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmOpen(true)}
            className="min-h-12 w-full rounded-xl bg-violet-600 px-4 py-3 text-base font-semibold text-white"
          >
            Megkaptam, rendben van
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void post(`/api/me/auction/orders/${order.id}/report-problem`, { note: problemNote })
            }
            className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-4 py-3 text-base font-semibold"
          >
            Problémát jelentek
          </button>
        </div>
      )}
      {canConfirm && (
        <textarea
          placeholder="Probléma leírása (nem kötelező)"
          className="w-full rounded border px-2 py-1 text-sm min-h-[64px]"
          value={problemNote}
          onChange={(e) => setProblemNote(e.target.value)}
        />
      )}
      {order.receiptDecision === 'accepted' && (
        <p className="text-sm text-foreground">
          Átvétel rögzítve.
          {sellerPayoutBuyerNotice(order.payoutStatus)
            ? ` ${sellerPayoutBuyerNotice(order.payoutStatus)}`
            : null}
        </p>
      )}
      {confirmOpen &&
        createPortal(
          <div className="fixed inset-0 z-[400] flex items-end justify-center sm:items-center" role="presentation">
            <button
              type="button"
              className="absolute inset-0 bg-black/65"
              aria-label="Háttér bezárása"
              onClick={() => setConfirmOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="receipt-payout-title"
              className="relative z-10 flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] text-foreground shadow-xl dark:bg-[#0c1222] sm:max-w-md sm:rounded-2xl"
            >
              <div className="flex items-start justify-between gap-3 px-4 pt-4">
                <h2 id="receipt-payout-title" className="text-lg font-semibold">
                  {RECEIPT_PAYOUT_CONFIRM.title}
                </h2>
                <button
                  type="button"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-lg"
                  aria-label="Bezárás"
                  onClick={() => setConfirmOpen(false)}
                >
                  ×
                </button>
              </div>
              <p className="px-4 py-3 text-sm leading-relaxed">{RECEIPT_PAYOUT_CONFIRM.body}</p>
              <div className="sticky bottom-0 grid grid-cols-1 gap-2 border-t border-[var(--border)] bg-white p-4 dark:bg-[#0c1222]">
                <button
                  type="button"
                  disabled={busy}
                  className="min-h-12 w-full rounded-xl bg-violet-600 px-4 py-3 text-base font-semibold text-white"
                  onClick={() => {
                    setConfirmOpen(false)
                    void post(`/api/me/auction/orders/${order.id}/confirm-receipt`)
                  }}
                >
                  {RECEIPT_PAYOUT_CONFIRM.confirm}
                </button>
                <button
                  type="button"
                  className="min-h-12 w-full rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-base font-semibold dark:bg-[#0c1222]"
                  onClick={() => setConfirmOpen(false)}
                >
                  {RECEIPT_PAYOUT_CONFIRM.cancel}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      {order.receiptDecision === 'auto_accepted' && (
        <p className="text-sm text-foreground">A határidő lejárt, a rendelés automatikusan lezárult.</p>
      )}
      {order.receiptDecision === 'problem' && (
        <p className="text-sm text-foreground">Probléma rögzítve. Az eladó kifizetése az ügy rendezéséig áll.</p>
      )}
      {message && <p className="text-sm text-red-600">{message}</p>}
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