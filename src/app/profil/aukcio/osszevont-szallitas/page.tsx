'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useLocale } from '@/context/LocaleContext'

type Bundle = {
  id: string
  status: string
  seller: { displayName: string }
  items: { auctionOrder: { listing: { title: string } } }[]
}

export default function CombinedShippingPage() {
  const { t } = useLocale()
  const [bundles, setBundles] = useState<Bundle[]>([])
  const [orderIds, setOrderIds] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    const res = await fetch('/api/me/auction/shipment-bundles')
    if (res.ok) {
      const data = (await res.json()) as { bundles: Bundle[] }
      setBundles(data.bundles)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function createBundle(e: React.FormEvent) {
    e.preventDefault()
    const ids = orderIds
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    const res = await fetch('/api/me/auction/shipment-bundles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ auctionOrderIds: ids }),
    })
    const data = await res.json()
    setMessage(res.ok ? 'OK' : JSON.stringify(data))
    await load()
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link href="/profil/aukcio" className="text-sm text-muted hover:text-accent">
        ← {t('auction.profile.title')}
      </Link>
      <h1 className="font-heading text-2xl font-bold mt-4 mb-6">{t('auction.profile.shippingBundles')}</h1>
      <form onSubmit={createBundle} className="space-y-3 mb-8">
        <label className="block text-sm text-muted">Auction order ID-k (vesszővel, min. 2, egy eladó)</label>
        <textarea
          className="w-full rounded-lg border border-[var(--border)] p-2 text-sm min-h-[80px]"
          value={orderIds}
          onChange={(e) => setOrderIds(e.target.value)}
        />
        <button type="submit" className="rounded-lg bg-violet-600 px-4 py-2 text-white text-sm">
          {t('auction.profile.shippingBundles')}
        </button>
        {message && <p className="text-xs text-muted">{message}</p>}
      </form>
      <ul className="space-y-4">
        {bundles.map((b) => (
          <li key={b.id} className="rounded-lg border border-[var(--border)] p-4 text-sm">
            <p className="font-medium">
              {b.seller.displayName} · {b.status}
            </p>
            <ul className="mt-2 text-muted">
              {b.items.map((it, i) => (
                <li key={i}>• {it.auctionOrder.listing.title}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  )
}