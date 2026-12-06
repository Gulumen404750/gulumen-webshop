'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'

type ListingRow = {
  id: string
  title: string
  status: string
  currentPriceHuf: number
  endsAt: string
  _count: { bids: number }
}

export default function ProfilSellerListingsPage() {
  const { isLoggedIn, authChecked } = useAuth()
  const router = useRouter()
  const [listings, setListings] = useState<ListingRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!authChecked) return
    if (!isLoggedIn) {
      router.replace('/profil?login=1')
      return
    }
    fetch('/api/me/auction/listings')
      .then((r) => r.json())
      .then((d) => setListings(d.listings ?? []))
      .finally(() => setLoading(false))
  }, [isLoggedIn, authChecked, router])

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="font-heading text-2xl font-bold">Saját aukcióim</h1>
        <Link href="/auction/create?new=1" className="text-sm text-accent underline">
          Új hirdetés
        </Link>
      </div>
      {loading ? (
        <p className="text-muted text-sm">Betöltés…</p>
      ) : listings.length === 0 ? (
        <p className="text-muted">Még nincs aukciód.</p>
      ) : (
        <ul className="space-y-4">
          {listings.map((l) => (
            <li key={l.id} className="rounded-xl border border-[var(--border)] p-4">
              <Link href={`/auction/${l.id}`} className="font-semibold">
                {l.title}
              </Link>
              <p className="text-sm text-muted mt-1">
                {l.status} · {l._count.bids} licit · {l.currentPriceHuf.toLocaleString('hu-HU')} Ft
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}