'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { MarketplaceDisputeForm } from '@/components/MarketplaceDisputeForm'

type OrderRow = {
  id: string
  status: string
  finalPriceHuf: number
  sellerFeeHuf: number
  buyerFeeHuf: number
  listing: { title: string }
}

export default function ProfilAuctionOrdersPage() {
  const { isLoggedIn, authChecked } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState<string | null>(null)

  useEffect(() => {
    if (!authChecked) return
    if (!isLoggedIn) {
      router.replace('/profil?login=1')
      return
    }
    fetch('/api/me/auction/orders')
      .then((r) => r.json())
      .then((d) => setOrders(d.orders ?? []))
      .finally(() => setLoading(false))
  }, [isLoggedIn, authChecked, router])

  async function pay(orderId: string) {
    setPaying(orderId)
    const res = await fetch('/api/auction/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    })
    const data = await res.json()
    if (data.checkoutUrl) window.location.href = data.checkoutUrl
    else alert(data.note ?? data.code ?? 'Fizetés nem indítható')
    setPaying(null)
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
            <li key={o.id} className="rounded-xl border border-[var(--border)] p-4 space-y-3">
              <p className="font-semibold">{o.listing.title}</p>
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
              <MarketplaceDisputeForm auctionOrderId={o.id} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}