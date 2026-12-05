'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function CreateAuctionForm() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startPriceHuf, setStartPriceHuf] = useState(1000)
  const [durationDays, setDurationDays] = useState(7)
  const [error, setError] = useState('')
  const [aiLoading, setAiLoading] = useState(false)

  async function suggestFromAi() {
    setAiLoading(true)
    try {
      const res = await fetch('/api/auction/ai-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keywords: title || 'Használt tárgy', condition: 'jó' }),
      })
      const data = await res.json()
      if (data.title) setTitle(data.title)
      if (data.description) setDescription(data.description)
    } finally {
      setAiLoading(false)
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const res = await fetch('/api/auction/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, startPriceHuf, durationDays }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setError(data.error ?? 'create_failed')
      return
    }
    router.push(`/auction/${data.listing.id}`)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <button
        type="button"
        onClick={suggestFromAi}
        disabled={aiLoading}
        className="text-sm text-accent underline disabled:opacity-50"
      >
        {aiLoading ? 'AI…' : 'AI szöveg javaslat (kulcsszó alapján)'}
      </button>
      <Field label="Cím">
        <input
          required
          aria-label="Cím"
          className="w-full rounded-lg border border-[var(--border)] px-3 py-2 bg-background"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <Field label="Leírás">
        <textarea
          className="w-full rounded-lg border border-[var(--border)] px-3 py-2 bg-background min-h-[120px]"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field label="Kikiáltási ár (Ft)">
        <input
          type="number"
          min={1}
          className="w-full rounded-lg border border-[var(--border)] px-3 py-2 bg-background"
          value={startPriceHuf}
          onChange={(e) => setStartPriceHuf(Number(e.target.value))}
        />
      </Field>
      <Field label="Időtartam (nap, max 30)">
        <input
          type="number"
          min={1}
          max={30}
          className="w-full rounded-lg border border-[var(--border)] px-3 py-2 bg-background"
          value={durationDays}
          onChange={(e) => setDurationDays(Number(e.target.value))}
        />
      </Field>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" className="px-4 py-2 rounded-lg bg-accent text-white font-medium">
        Közzététel
      </button>
    </form>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  )
}