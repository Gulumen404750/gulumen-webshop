'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

const STEPS = ['Fotók', 'Termék', 'Aukció', 'Szállítás', 'Előnézet'] as const

export function CreateAuctionWizard() {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState({
    imageUrls: '' as string,
    coverIndex: 0,
    title: '',
    description: '',
    category: '',
    subcategory: '',
    brand: '',
    size: '',
    color: '',
    material: '',
    conditionLabel: '',
    defects: '',
    startPriceHuf: 1000,
    reservePriceHuf: '' as string,
    bidIncrementHuf: '' as string,
    buyNowPriceHuf: '' as string,
    durationDays: 7,
    shippingNote: '',
  })

  const images = draft.imageUrls
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

  async function suggestAi() {
    const res = await fetch('/api/auction/ai-suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywords: draft.title || draft.brand || 'Használt tárgy', condition: draft.conditionLabel }),
    })
    const data = await res.json()
    if (data.title) setDraft((d) => ({ ...d, title: data.title }))
    if (data.description) setDraft((d) => ({ ...d, description: data.description }))
  }

  async function publish() {
    setError('')
    const res = await fetch('/api/auction/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: draft.title,
        description: draft.description,
        startPriceHuf: draft.startPriceHuf,
        durationDays: draft.durationDays,
        bidIncrementHuf: draft.bidIncrementHuf ? Number(draft.bidIncrementHuf) : undefined,
        reservePriceHuf: draft.reservePriceHuf ? Number(draft.reservePriceHuf) : undefined,
        buyNowPriceHuf: draft.buyNowPriceHuf ? Number(draft.buyNowPriceHuf) : undefined,
        brand: draft.brand || undefined,
        size: draft.size || undefined,
        color: draft.color || undefined,
        material: draft.material || undefined,
        conditionLabel: draft.conditionLabel || undefined,
        category: draft.category || undefined,
        subcategory: draft.subcategory || undefined,
        defects: draft.defects || undefined,
        coverImage: images[draft.coverIndex] ?? images[0],
        images,
        shippingOptions: { note: draft.shippingNote },
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      setError(data.error ?? 'publish_failed')
      return
    }
    router.push(`/auction/${data.listing.id}`)
  }

  return (
    <div className="max-w-2xl">
      <ol className="flex flex-wrap gap-2 mb-8 text-xs font-medium">
        {STEPS.map((label, i) => (
          <li
            key={label}
            className={`px-3 py-1 rounded-full ${i === step ? 'bg-violet-600 text-white' : 'bg-[var(--border)] text-muted'}`}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section className="space-y-4">
          <p className="text-sm text-muted">Képek URL-jei soronként (mobil kamera feltöltés – következő iteráció). Válaszd ki a borítókép indexét.</p>
          <textarea
            className="w-full min-h-[120px] border rounded-xl px-3 py-2 bg-background"
            placeholder="https://..."
            value={draft.imageUrls}
            onChange={(e) => setDraft((d) => ({ ...d, imageUrls: e.target.value }))}
          />
          <label className="text-sm">
            Borítókép index
            <input
              type="number"
              min={0}
              className="w-full border rounded-lg px-2 py-1 mt-1"
              value={draft.coverIndex}
              onChange={(e) => setDraft((d) => ({ ...d, coverIndex: Number(e.target.value) }))}
            />
          </label>
        </section>
      )}

      {step === 1 && (
        <section className="space-y-3">
          <button type="button" onClick={suggestAi} className="text-sm text-violet-400 underline">
            AI leírás javaslat
          </button>
          <Field label="Cím" value={draft.title} onChange={(v) => setDraft((d) => ({ ...d, title: v }))} />
          <Field label="Leírás" value={draft.description} onChange={(v) => setDraft((d) => ({ ...d, description: v }))} multiline />
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Kategória" value={draft.category} onChange={(v) => setDraft((d) => ({ ...d, category: v }))} />
            <Field label="Alkategória" value={draft.subcategory} onChange={(v) => setDraft((d) => ({ ...d, subcategory: v }))} />
            <Field label="Márka" value={draft.brand} onChange={(v) => setDraft((d) => ({ ...d, brand: v }))} />
            <Field label="Méret" value={draft.size} onChange={(v) => setDraft((d) => ({ ...d, size: v }))} />
            <Field label="Szín" value={draft.color} onChange={(v) => setDraft((d) => ({ ...d, color: v }))} />
            <Field label="Anyag" value={draft.material} onChange={(v) => setDraft((d) => ({ ...d, material: v }))} />
            <Field label="Állapot" value={draft.conditionLabel} onChange={(v) => setDraft((d) => ({ ...d, conditionLabel: v }))} />
          </div>
          <Field label="Hibák" value={draft.defects} onChange={(v) => setDraft((d) => ({ ...d, defects: v }))} multiline />
        </section>
      )}

      {step === 2 && (
        <section className="space-y-3">
          <Field label="Kikiáltási ár (Ft)" value={String(draft.startPriceHuf)} onChange={(v) => setDraft((d) => ({ ...d, startPriceHuf: Number(v) }))} />
          <Field label="Min. eladási ár (Ft)" value={draft.reservePriceHuf} onChange={(v) => setDraft((d) => ({ ...d, reservePriceHuf: v }))} />
          <Field label="Licitlépcső (Ft)" value={draft.bidIncrementHuf} onChange={(v) => setDraft((d) => ({ ...d, bidIncrementHuf: v }))} />
          <Field label="Azonnali vétel (Ft)" value={draft.buyNowPriceHuf} onChange={(v) => setDraft((d) => ({ ...d, buyNowPriceHuf: v }))} />
          <Field label="Időtartam (nap)" value={String(draft.durationDays)} onChange={(v) => setDraft((d) => ({ ...d, durationDays: Number(v) }))} />
        </section>
      )}

      {step === 3 && (
        <section className="space-y-3">
          <p className="text-sm text-muted">Szállítási lehetőségek szövegesen (csomagpont, házhoz, személyes – részletes UI később).</p>
          <Field label="Szállítás" value={draft.shippingNote} onChange={(v) => setDraft((d) => ({ ...d, shippingNote: v }))} multiline />
        </section>
      )}

      {step === 4 && (
        <section className="rounded-2xl border border-violet-500/20 p-6 space-y-2 text-sm">
          <h3 className="font-bold text-lg">{draft.title || '—'}</h3>
          <p className="text-muted whitespace-pre-wrap">{draft.description}</p>
          <p>Kikiáltás: {draft.startPriceHuf.toLocaleString('hu-HU')} Ft · {draft.durationDays} nap</p>
          {error && <p className="text-red-600">{error}</p>}
        </section>
      )}

      <div className="flex gap-3 mt-8">
        {step > 0 && (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="px-4 py-2 rounded-xl border">
            Vissza
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={() => setStep((s) => s + 1)} className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold">
            Tovább
          </button>
        ) : (
          <button type="button" onClick={publish} className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold">
            Közzététel
          </button>
        )}
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  multiline,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  multiline?: boolean
}) {
  return (
    <label className="block text-sm">
      {label}
      {multiline ? (
        <textarea className="w-full mt-1 border rounded-lg px-2 py-1 min-h-[80px]" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="w-full mt-1 border rounded-lg px-2 py-1" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  )
}