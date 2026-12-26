'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { MarketplaceDisputeForm } from '@/components/MarketplaceDisputeForm'
import { AuctionOrderRatingSection } from '@/components/auction/AuctionOrderRatingSection'

type OrderRow = {
  id: string
  status: string
  finalPriceHuf: number
  sellerFeeHuf: number
  buyerFeeHuf: number
  buyerUserId: string
  deliveredAt: string | null
  receiptDeadlineAt: string | null
  receiptDecision: string | null
  payoutStatus: string | null
  buyerConfirmedReceiptAt: string | null
  sellerRating: { id: string } | null
  listing: {
    title: string
    id: string
    sellerProfileId: string
    seller: { userId: string }
  }
}

export default function ProfilAuctionOrdersPage() {
  const { isLoggedIn, authChecked } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState<string | null>(null)
  const [viewerUserId, setViewerUserId] = useState<string | null>(null)
  const [simulatedDelivery, setSimulatedDelivery] = useState(false)
  const focusOrder = searchParams.get('order')

  const reload = useCallback(() => {
    fetch('/api/me/auction/orders')
      .then((r) => r.json())
      .then((d) => {
        setOrders(d.orders ?? [])
        setSimulatedDelivery(Boolean(d.simulatedDelivery))
      })
  }, [])

  useEffect(() => {
    if (!authChecked) return
    if (!isLoggedIn) {
      router.replace('/profil?login=1')
      return
    }
    fetch('/api/me/profile')
      .then((r) => r.json())
      .then((d) => setViewerUserId(d.user?.id ?? null))
    reload()
    setLoading(false)
  }, [isLoggedIn, authChecked, router, reload])

  async function pay(orderId: string) {
    setPaying(orderId)
    try {
      const res = await fetch('/api/auction/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      })
      const data = await res.json().catch(() => ({}))
      if (data.checkoutUrl) window.location.href = data.checkoutUrl
      else if (data.simulated) reload()
      else alert(data.note ?? data.code ?? 'Fizetés nem indítható')
    } catch {
      alert('Fizetés nem indítható')
    } finally {
      setPaying(null)
    }
  }

  const success = searchParams.get('success')

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="font-heading text-2xl font-bold mb-6">Megnyert aukciók</h1>
      {success && <p className="text-green-700 text-sm mb-4">Fizetési folyamat elindítva (Stripe teszt mód).</p>}
      {loading ? (
        <p className="text-muted text-sm">Betöltés…</p>
      ) : orders.length === 0 ? (
        <p className="text-muted">Nincs aukciós rendelésed.</p>
      ) : (
        <ul className="space-y-6">
          {orders.map((o) => (
            <li
              key={o.id}
              id={`order-${o.id}`}
              className={`rounded-xl border p-4 space-y-3 ${focusOrder === o.id ? 'border-violet-500' : 'border-[var(--border)]'}`}
            >
              <Link href={`/profil/aukcio/vasarlas/${o.id}`} className="font-semibold text-violet-800 underline dark:text-violet-200">
                {o.listing.title}
              </Link>
              <p className="text-sm text-muted">
                {o.finalPriceHuf.toLocaleString('hu-HU')} Ft + díjak · {o.status}
              </p>
              {o.status === 'pending_payment' && (
                <button
                  type="button"
                  disabled={paying === o.id}
                  onClick={() => pay(o.id)}
                  className="px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium"
                >
                  Fizetés (aukciós checkout)
                </button>
              )}
              {viewerUserId && (
                <AuctionOrderRatingSection
                  order={o}
                  viewerUserId={viewerUserId}
                  simulatedDelivery={simulatedDelivery}
                  onUpdated={reload}
                />
              )}
              <MarketplaceDisputeForm auctionOrderId={o.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}