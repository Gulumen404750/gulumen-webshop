'use client'

import { useState } from 'react'

export function SellerRatingForm({ listingId }: { listingId: string }) {
  const [stars, setStars] = useState(5)
  const [comment, setComment] = useState('')
  const [done, setDone] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/me/auction/ratings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId, stars, comment }),
    })
    if (res.ok) setDone(true)
  }

  if (done) return <p className="text-sm text-green-700 mt-4">Köszönjük az értékelést!</p>

  return (
    <form onSubmit={submit} className="mt-8 border-t pt-6 space-y-2">
      <h3 className="font-semibold text-sm">Értékelés az eladóról</h3>
      <select
        value={stars}
        onChange={(e) => setStars(Number(e.target.value))}
        className="border rounded px-2 py-1 text-sm"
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
        className="w-full border rounded px-2 py-1 text-sm"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <button type="submit" className="text-sm px-3 py-1 bg-accent text-white rounded">
        Küldés
      </button>
    </form>
  )
}