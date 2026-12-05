'use client'

import { useState } from 'react'

type Props = { listingId?: string; auctionOrderId?: string }

export function MarketplaceDisputeForm({ listingId, auctionOrderId }: Props) {
  const [open, setOpen] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [done, setDone] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/me/auction/disputes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, body, listingId, auctionOrderId }),
    })
    if (res.ok) {
      setDone(true)
      setOpen(false)
    }
  }

  if (done) return <p className="text-sm text-green-700">Panasz rögzítve – ügyfélszolgálatunk felülvizsgálja.</p>

  return (
    <div className="text-sm">
      {!open ? (
        <button type="button" className="text-accent underline" onClick={() => setOpen(true)}>
          Panasz / vitás ügy
        </button>
      ) : (
        <form onSubmit={submit} className="space-y-2 mt-2">
          <input
            required
            placeholder="Tárgy"
            className="w-full border rounded px-2 py-1"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
          <textarea
            required
            placeholder="Leírás"
            className="w-full border rounded px-2 py-1 min-h-[80px]"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="submit" className="px-3 py-1 bg-foreground text-background rounded">
              Beküldés
            </button>
            <button type="button" onClick={() => setOpen(false)}>
              Mégse
            </button>
          </div>
        </form>
      )}
    </div>
  )
}