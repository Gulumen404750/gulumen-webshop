'use client'

import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import {
  AuctionImageUploader,
  type AuctionImageSlot,
  serializeAuctionImagesForDraft,
  countReadyAuctionImages,
  hasPendingAuctionUploads,
} from '@/components/auction/AuctionImageUploader'
import { AUCTION_MIN_PHOTOS } from '@/lib/auction-image-limits'
import { AuctionBetaActionNotice } from '@/components/auction/AuctionBetaActionNotice'
import { useLocale } from '@/context/LocaleContext'

const STEPS = ['Fotók', 'Termék', 'Aukció', 'Szállítás', 'Előnézet'] as const
const DRAFT_KEY = 'gulumen-auction-listing-draft'

type Draft = {
  images: AuctionImageSlot[]
  title: string
  description: string
  category: string
  subcategory: string
  brand: string
  size: string
  color: string
  material: string
  conditionLabel: string
  defects: string
  startPriceHuf: number
  reservePriceHuf: string
  bidIncrementHuf: string
  buyNowPriceHuf: string
  durationDays: number
  shippingNote: string
}

const emptyDraft = (): Draft => ({
  images: [],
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
  reservePriceHuf: '',
  bidIncrementHuf: '',
  buyNowPriceHuf: '',
  durationDays: 7,
  shippingNote: '',
})

function migrateDraftImages(raw: unknown): AuctionImageSlot[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      const o = item as Record<string, unknown>
      const url = typeof o.url === 'string' ? o.url : undefined
      const localPreview =
        typeof o.localPreview === 'string' ? o.localPreview : url ?? ''
      const id = typeof o.id === 'string' ? o.id : `legacy-${url ?? Math.random()}`
      if (!url && !localPreview) return null
      return {
        id,
        localPreview: url ?? localPreview,
        url,
        status: url ? ('done' as const) : ('error' as const),
        progress: url ? 100 : 0,
      }
    })
    .filter(Boolean) as AuctionImageSlot[]
}

export function CreateAuctionWizard() {
  const router = useRouter()
  const { t } = useLocale()
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [uploadBusy, setUploadBusy] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Record<string, unknown>
      setDraft({
        ...emptyDraft(),
        ...parsed,
        images: migrateDraftImages(parsed.images),
      })
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const toSave = {
          ...draft,
          images: serializeAuctionImagesForDraft(draft.images),
        }
        localStorage.setItem(DRAFT_KEY, JSON.stringify(toSave))
      } catch {
        /* quota */
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [draft])

  const orderedUrls = draft.images.filter((i) => i.url).map((i) => i.url!)

  function photosStepReady() {
    return (
      countReadyAuctionImages(draft.images) >= AUCTION_MIN_PHOTOS &&
      !hasPendingAuctionUploads(draft.images) &&
      !uploadBusy
    )
  }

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
    if (!photosStepReady()) {
      setError(t('auction.upload.publishNeedPhotos'))
      setStep(0)
      return
    }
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
        coverImage: orderedUrls[0],
        images: orderedUrls,
        shippingOptions: { note: draft.shippingNote },
      }),
    })
    const data = await res.json()
    if (!res.ok) {
      setError(data.error ?? 'publish_failed')
      return
    }
    localStorage.removeItem(DRAFT_KEY)
    router.push(`/auction/${data.listing.id}`)
  }

  function nextStep() {
    if (step === 0 && !photosStepReady()) {
      setError(t('auction.upload.stepBlocked'))
      return
    }
    setError('')
    setStep((s) => s + 1)
  }

  return (
    <div className="max-w-2xl pb-8">
      <AuctionBetaActionNotice />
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
          <AuctionImageUploader
            images={draft.images}
            onChange={(images) => setDraft((d) => ({ ...d, images }))}
            onBusyChange={setUploadBusy}
          />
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
          <p className="text-sm text-muted">Add meg a szállítási lehetőségeket (csomagpont, futár, személyes átvétel).</p>
          <Field label="Szállítás" value={draft.shippingNote} onChange={(v) => setDraft((d) => ({ ...d, shippingNote: v }))} multiline />
        </section>
      )}

      {step === 4 && (
        <section className="rounded-2xl border border-violet-500/20 p-6 space-y-3 text-sm">
          <h3 className="font-bold text-lg">{draft.title || '—'}</h3>
          {orderedUrls.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {orderedUrls.map((url, i) => (
                <div
                  key={url}
                  className="relative h-20 w-20 shrink-0 rounded-lg overflow-hidden border border-[var(--border)]"
                >
                  <Image src={url} alt="" fill className="object-cover" sizes="80px" unoptimized />
                  {i === 0 && (
                    <span className="absolute bottom-0 inset-x-0 bg-violet-600/90 text-[9px] text-center text-white py-0.5">
                      {t('auction.upload.cover')}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
          <p className="text-muted whitespace-pre-wrap">{draft.description}</p>
          <p>Kikiáltás: {draft.startPriceHuf.toLocaleString('hu-HU')} Ft · {draft.durationDays} nap</p>
          <p>{orderedUrls.length} fotó</p>
          {error && <p className="text-red-600">{error}</p>}
        </section>
      )}

      {error && step !== 4 && <p className="text-red-600 text-sm mt-4">{error}</p>}

      <div className="flex gap-3 mt-8">
        {step > 0 && (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="px-4 py-2 rounded-xl border">
            Vissza
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={nextStep}
            disabled={step === 0 && !photosStepReady()}
            className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold disabled:opacity-50"
          >
            Tovább
          </button>
        ) : (
          <button type="button" onClick={publish} className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold">
            Közzététel
          </button>
        )}
      </div>
      <p className="text-xs text-muted mt-4">A piszkozat automatikusan mentésre kerül ezen az eszközön.</p>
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
        <textarea className="w-full mt-1 border rounded-lg px-2 py-1 min-h-[80px] bg-background" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="w-full mt-1 border rounded-lg px-2 py-1 bg-background" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  )
}