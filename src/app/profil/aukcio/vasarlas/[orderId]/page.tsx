'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useParams, useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { AuctionOrderRatingSection } from '@/components/auction/AuctionOrderRatingSection'
import { AuctionListingShippingSummary } from '@/components/auction/AuctionListingShippingSummary'
import { AuctionSellerMessageButton } from '@/components/auction/AuctionSellerMessageButton'
import { auctionOrderLoginPath, auctionOrderReceiptStatus, formatReceiptDeadline, sellerPayoutLabel } from '@/lib/auction-receipt-payout'
import { normalizeImageUrl } from '@/lib/product-images'

type OrderPage = {
  id: string
  status: string
  finalPriceHuf: number
  buyerFeeHuf: number
  totalHuf: number
  paymentProvider: string | null
  buyerUserId: string
  deliveredAt: string | null
  receiptDeadlineAt: string | null
  receiptDecision: string | null
  payoutStatus: string | null
  buyerConfirmedReceiptAt: string | null
  sellerRating: { id: string } | null
  listing: {
    id: string
    title: string
    coverImage: string | null
    currency: string
    shippingOptions: unknown
    sellerProfileId: string
    sellerName: string
    seller: { userId: string }
  }
}

export default function AuctionOrderDetailPage() {
  const params = useParams<{ orderId: string }>()
  const orderId = params.orderId
  const router = useRouter()
  const { isLoggedIn, authChecked } = useAuth()
  const [order, setOrder] = useState<OrderPage | null>(null)
  const [viewerUserId, setViewerUserId] = useState<string | null>(null)
  const [simulatedDelivery, setSimulatedDelivery] = useState(false)
  const [missing, setMissing] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!authChecked || !orderId) return
    if (!isLoggedIn) {
      router.replace(auctionOrderLoginPath(orderId))
      return
    }
    let cancelled = false
    setLoading(true)
    Promise.all([
      fetch(`/api/me/auction/orders/${encodeURIComponent(orderId)}`, { cache: 'no-store' }).then(async (r) => {
        if (r.status === 404) return { missing: true as const }
        if (!r.ok) return { missing: false as const, order: null }
        return r.json()
      }),
      fetch('/api/me/profile').then((r) => (r.ok ? r.json() : null)),
    ]).then(([payload, profile]) => {
      if (cancelled) return
      setViewerUserId(profile?.user?.id ?? null)
      if (payload && 'missing' in payload && payload.missing) {
        setMissing(true)
        setOrder(null)
      } else {
        setMissing(false)
        setOrder(payload?.order ?? null)
        setSimulatedDelivery(Boolean(payload?.simulatedDelivery))
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [authChecked, isLoggedIn, orderId, router])

  function reload() {
    setLoading(true)
    fetch(`/api/me/auction/orders/${encodeURIComponent(orderId)}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((payload) => {
        setOrder(payload?.order ?? null)
        setSimulatedDelivery(Boolean(payload?.simulatedDelivery))
        setLoading(false)
      })
  }

  if (!authChecked || (!isLoggedIn && !missing)) {
    return <p className="px-4 py-8 text-sm text-muted">Belépés a rendeléshez…</p>
  }

  if (loading) return <p className="px-4 py-8 text-sm text-muted">Betöltés…</p>

  if (missing || !order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <p className="text-foreground">Ez a rendelés nem elérhető.</p>
        <Link href="/profil/aukcio/vasarlas" className="mt-3 inline-block text-sm text-violet-700 underline">
          Saját vásárlásaim
        </Link>
      </div>
    )
  }

  const statusLabel = auctionOrderReceiptStatus({
    status: order.status,
    deliveredAt: order.deliveredAt ? new Date(order.deliveredAt) : null,
    receiptDecision: order.receiptDecision,
  })
  const deadlineLabel = order.receiptDeadlineAt
    ? formatReceiptDeadline(new Date(order.receiptDeadlineAt))
    : null
  const awaiting = Boolean(order.deliveredAt && !order.receiptDecision)
  const image = order.listing.coverImage ? normalizeImageUrl(order.listing.coverImage) : '/icon.png'

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <Link href="/profil/aukcio/vasarlas" className="text-sm text-violet-700 underline dark:text-violet-300">
        Saját vásárlásaim
      </Link>
      <article className="mt-4 space-y-4">
        <div className="flex gap-3">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--border)] sm:h-32 sm:w-32">
            <Image src={image} alt="" fill className="object-cover" unoptimized />
          </div>
          <div className="min-w-0">
            <h1 className="font-heading text-xl font-bold text-foreground sm:text-2xl">{order.listing.title}</h1>
            <p className="mt-1 text-sm text-muted">
              Eladó: <span className="font-semibold text-foreground">{order.listing.sellerName}</span>
            </p>
          </div>
        </div>

        {viewerUserId && (
          <AuctionSellerMessageButton
            sellerProfileId={order.listing.sellerProfileId}
            sellerUserId={order.listing.seller.userId}
            viewerUserId={viewerUserId}
            contextListingId={order.listing.id}
            label="Üzenet az eladónak"
            unavailableMessage="Az üzenetküldés most nem elérhető."
            prominent
          />
        )}

        <section className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 text-sm">
          <h2 className="font-semibold text-foreground">Ár</h2>
          <dl className="mt-2 space-y-1">
            <div className="flex justify-between gap-3">
              <dt>Tétel ára</dt>
              <dd className="tabular-nums">{order.finalPriceHuf.toLocaleString('hu-HU')} Ft</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Vevői díj</dt>
              <dd className="tabular-nums">{order.buyerFeeHuf.toLocaleString('hu-HU')} Ft</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-[var(--border)] pt-2 font-semibold">
              <dt>Végösszeg</dt>
              <dd className="tabular-nums">{order.totalHuf.toLocaleString('hu-HU')} Ft</dd>
            </div>
          </dl>
          <p className="mt-3 text-muted">
            Vevő fizetése: <span className="font-medium text-foreground">{paymentLabel(order.status, order.paymentProvider)}</span>
          </p>
          <p className="text-muted">
            Eladói kifizetés:{' '}
            <span className="font-medium text-foreground">
              {sellerPayoutLabel({ payoutStatus: order.payoutStatus, buyerPaid: order.status === 'paid' })}
            </span>
          </p>
        </section>

        <section
          className={`rounded-xl border p-4 ${awaiting ? 'border-violet-500 bg-violet-500/10' : 'border-[var(--border)] bg-[var(--card-bg)]'}`}
        >
          <h2 className="font-semibold text-foreground">{statusLabel}</h2>
          {awaiting && deadlineLabel && (
            <p className="mt-2 text-sm text-foreground">Határidő: {deadlineLabel}</p>
          )}
        </section>

        <AuctionListingShippingSummary shippingOptions={order.listing.shippingOptions} listingCurrency={order.listing.currency} />
        <section className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 text-sm">
          <h2 className="font-semibold text-foreground">Csomagkövetés</h2>
          {order.deliveredAt ? (
            <p className="mt-2 text-foreground">
              Kézbesítve: {formatReceiptDeadline(new Date(order.deliveredAt))}. Futárszám nincs rögzítve, a próbaüzem nem indít valódi feladást.
            </p>
          ) : (
            <p className="mt-2 text-muted">
              Még nincs igazolt kézbesítés és csomagszám. Valódi futárfeladás nincs bekötve.
            </p>
          )}
        </section>

        {viewerUserId && (
          <AuctionOrderRatingSection
            order={{
              ...order,
              listing: {
                id: order.listing.id,
                sellerProfileId: order.listing.sellerProfileId,
                seller: order.listing.seller,
              },
            }}
            viewerUserId={viewerUserId}
            simulatedDelivery={simulatedDelivery}
            onUpdated={reload}
          />
        )}
      </article>
    </div>
  )
}

function paymentLabel(status: string, provider: string | null): string {
  if (status === 'pending_payment') return 'Fizetésre vár'
  if (status === 'paid' && provider === 'simulated') return 'Fizetve (szimulált, valódi terhelés nincs)'
  if (status === 'paid') return 'Fizetve'
  if (status === 'refunded') return 'Visszatérítve'
  if (status === 'cancelled') return 'Törölve'
  return status
}
