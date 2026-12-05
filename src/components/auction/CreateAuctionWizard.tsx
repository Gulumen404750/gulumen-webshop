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
import {
  AuctionListingProductStep,
  type ListingProductDraft,
} from '@/components/auction/AuctionListingProductStep'
import { useLocale } from '@/context/LocaleContext'
import { colorLabel, conditionLabel } from '@/lib/auction-listing-taxonomy'

const STEPS = ['Fotók', 'Termék', 'Aukció', 'Szállítás', 'Előnézet'] as const
const DRAFT_KEY = 'gulumen-auction-listing-draft'

type Draft = ListingProductDraft & {
  images: AuctionImageSlot[]
  startPriceHuf: number
  reservePriceHuf: string
  bidIncrementHuf: string
  buyNowPriceHuf: string
  durationDays: number
  shippingNote: string
  sellerOffersFreeShipping: boolean
}

const emptyProduct = (): ListingProductDraft => ({
  title: '',
  description: '',
  category: '',
  subcategory: '',
  categoryNodeId: '',
  brand: '',
  productModel: '',
  size: '',
  customSize: '',
  colorIds: [],
  materials: [],
  conditionId: '',
  defects: '',
  aiSellerHint: '',
  touched: {},
})

const emptyDraft = (): Draft => ({
  ...emptyProduct(),
  images: [],
  startPriceHuf: 1000,
  reservePriceHuf: '',
  bidIncrementHuf: '',
  buyNowPriceHuf: '',
  durationDays: 7,
  shippingNote: '',
  sellerOffersFreeShipping: false,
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

function migrateDraft(raw: Record<string, unknown>): Draft {
  const base = emptyDraft()
  const colorIds = Array.isArray(raw.colorIds)
    ? (raw.colorIds as string[])
    : typeof raw.color === 'string' && raw.color
      ? []
      : []
  return {
    ...base,
    ...raw,
    images: migrateDraftImages(raw.images),
    colorIds,
    materials: Array.isArray(raw.materials) ? (raw.materials as string[]) : [],
    touched: (raw.touched as Record<string, boolean>) ?? {},
    categoryNodeId: typeof raw.categoryNodeId === 'string' ? raw.categoryNodeId : '',
    conditionId: typeof raw.conditionId === 'string' ? raw.conditionId : '',
    customSize: typeof raw.customSize === 'string' ? raw.customSize : '',
    productModel: typeof raw.productModel === 'string' ? raw.productModel : '',
    aiSellerHint: typeof raw.aiSellerHint === 'string' ? raw.aiSellerHint : '',
  }
}

export function CreateAuctionWizard() {
  const router = useRouter()
  const { t, locale } = useLocale()
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [uploadBusy, setUploadBusy] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Record<string, unknown>
      setDraft(migrateDraft(parsed))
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

  function resolvedSize(): string | undefined {
    if (!draft.size) return undefined
    if (draft.size === '_custom') return draft.customSize.trim() || undefined
    if (draft.size === '_one_size') return locale === 'en' ? 'One size' : 'Egy méret'
    return draft.size
  }

  async function publish() {
    setError('')
    if (!photosStepReady()) {
      setError(t('auction.upload.publishNeedPhotos'))
      setStep(0)
      return
    }
    if (!draft.title.trim()) {
      setError(t('auction.listing.needTitle'))
      setStep(1)
      return
    }
    const color =
      draft.colorIds.length > 0 ? draft.colorIds.map((id) => colorLabel(id, locale)).join(', ') : undefined
    const material = draft.materials.length ? draft.materials.join(', ') : undefined
    const condition =
      draft.conditionId ? conditionLabel(draft.conditionId, locale) : undefined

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
        productModel: draft.productModel || undefined,
        size: resolvedSize(),
        color,
        colors: draft.colorIds,
        material,
        materials: draft.materials,
        conditionLabel: condition,
        category: draft.category || undefined,
        subcategory: draft.subcategory || undefined,
        categoryNodeId: draft.categoryNodeId || undefined,
        defects: draft.defects || undefined,
        coverImage: orderedUrls[0],
        images: orderedUrls,
        shippingOptions: {
          note: draft.shippingNote,
          sellerOffersFreeShipping: draft.sellerOffersFreeShipping,
        },
        aiLearning: draft.aiVisionCache
          ? {
              imageFingerprint: draft.aiVisionCache.fingerprint,
              suggestion: draft.aiVisionCache.suggestion,
              final: {
                title: draft.title,
                description: draft.description,
                brand: draft.brand || undefined,
                productModel: draft.productModel || undefined,
                size: resolvedSize(),
                colorIds: draft.colorIds,
                materials: draft.materials,
                categoryNodeId: draft.categoryNodeId || undefined,
                conditionId: draft.conditionId || undefined,
                defects: draft.defects || undefined,
              },
              imageUrls: orderedUrls,
            }
          : undefined,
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
    <div className="max-w-2xl">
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
        <AuctionListingProductStep
          draft={draft}
          setDraft={(action) =>
            setDraft((d) => ({
              ...d,
              ...(typeof action === 'function' ? action(d) : action),
            }))
          }
          imageUrls={orderedUrls}
        />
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
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.sellerOffersFreeShipping}
              onChange={(e) => setDraft((d) => ({ ...d, sellerOffersFreeShipping: e.target.checked }))}
            />
            Ingyenes szállítást vállalok (a webshop 25 000 Ft küszöb nem vonatkozik automatikusan)
          </label>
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