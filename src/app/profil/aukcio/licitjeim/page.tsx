'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'

type BidRow = {
  id: string
  amountHuf: number
  createdAt: string
  listing: { id: string; title: string; status: string; currentPriceHuf: number }
}

export default function ProfilAuctionBidsPage() {
  const { isLoggedIn, authChecked } = useAuth()
  const router = useRouter()
  const [bids, setBids] = useState<BidRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!authChecked) return
    if (!isLoggedIn) {
      router.replace('/profil?login=1')
      return
    }
    fetch('/api/me/auction/bids')
      .then((r) => r.json())
      .then((d) => setBids(d.bids ?? []))
      .finally(() => setLoading(false))
  }, [isLoggedIn, authChecked, router])

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="font-heading text-2xl font-bold mb-6">Licitjeim</h1>
      {loading ? (
        <p className="text-muted text-sm">Betöltés…</p>
      ) : bids.length === 0 ? (
        <p className="text-muted">
          Még nem licitáltál.{' '}
          <Link href="/auction" className="text-accent underline">
            Böngészés
          </Link>
        </p>
      ) : (
        <ul className="space-y-4">
          {bids.map((b) => (
            <li key={b.id} className="rounded-xl border border-[var(--border)] p-4">
              <Link href={`/auction/${b.listing.id}`} className="font-semibold hover:text-accent">
                {b.listing.title}
              </Link>
              <p className="text-sm text-muted mt-1">
                Licited: {b.amountHuf.toLocaleString('hu-HU')} Ft · Jelenlegi:{' '}
                {b.listing.currentPriceHuf.toLocaleString('hu-HU')} Ft
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}