'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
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
import {
  clearAiFilledFieldsOnImageChange,
  emptyAuctionListingDraftPayload,
  type AuctionListingDraftPayload,
} from '@/lib/auction-listing-draft'
import { fingerprintAuctionImageSlots as fpSlots } from '@/lib/auction-vision-fingerprint'

const STEPS = ['Fotók', 'Termék', 'Aukció', 'Szállítás', 'Előnézet'] as const

type Draft = AuctionListingDraftPayload

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

function payloadToDraft(payload: AuctionListingDraftPayload): Draft {
  return {
    ...emptyAuctionListingDraftPayload(),
    ...payload,
    images: Array.isArray(payload.images) ? payload.images : [],
    touched: payload.touched ?? {},
  }
}

function draftToPayload(draft: Draft): AuctionListingDraftPayload {
  return {
    ...draft,
    images: serializeAuctionImagesForDraft(draft.images) as AuctionImageSlot[],
  }
}

export function CreateAuctionWizard({ draftId: initialDraftId }: { draftId?: string }) {
  const router = useRouter()
  const { t, locale } = useLocale()
  const [draftId, setDraftId] = useState<string | undefined>(initialDraftId)
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Draft>(emptyAuctionListingDraftPayload)
  const [uploadBusy, setUploadBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const imageFpRef = useRef<string | null>(null)
  const saveRetryRef = useRef(0)

  const persistDraft = useCallback(
    async (payload: Draft, lastStep: number, retry = 0) => {
      if (!draftId) return
      setSaveStatus('saving')
      try {
        const res = await fetch(`/api/me/auction/drafts/${draftId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payload: draftToPayload(payload), lastStep }),
        })
        if (!res.ok) throw new Error('save_failed')
        setSaveStatus('saved')
        saveRetryRef.current = 0
      } catch {
        if (retry < 3) {
          window.setTimeout(() => void persistDraft(payload, lastStep, retry + 1), 1200 * (retry + 1))
        } else {
          setSaveStatus('error')
        }
      }
    },
    [draftId]
  )

  const bootOnceRef = useRef(false)
  useEffect(() => {
    if (bootOnceRef.current) return
    bootOnceRef.current = true
    let cancelled = false
    async function boot() {
      try {
        if (draftId) {
          const res = await fetch(`/api/me/auction/drafts/${draftId}`)
          if (!res.ok) throw new Error('load_failed')
          const data = await res.json()
          if (cancelled) return
          setDraft(payloadToDraft(data.draft.payload))
          setStep(typeof data.draft.lastStep === 'number' ? data.draft.lastStep : 0)
          imageFpRef.current = fpSlots(payloadToDraft(data.draft.payload).images)
          setLoaded(true)
          return
        }
        const createRes = await fetch('/api/me/auction/drafts', { method: 'POST' })
        if (!createRes.ok) throw new Error('create_failed')
        const created = await createRes.json()
        if (cancelled) return
        setDraftId(created.draft.id)
        router.replace(`/auction/create?draft=${created.draft.id}`)
        setLoaded(true)
      } catch {
        if (!cancelled) setError(t('auction.draft.loadError'))
      }
    }
    void boot()
    return () => {
      cancelled = true
    }
  }, [draftId, router, t])

  useEffect(() => {
    if (!loaded || !draftId) return
    const fp = fpSlots(draft.images)
    if (imageFpRef.current !== null && imageFpRef.current !== fp) {
      setDraft((d) => clearAiFilledFieldsOnImageChange(d, imageFpRef.current, fp))
    }
    imageFpRef.current = fp
  }, [draft.images, loaded, draftId])

  useEffect(() => {
    if (!loaded || !draftId) return
    const timer = window.setTimeout(() => void persistDraft(draft, step), 550)
    return () => window.clearTimeout(timer)
  }, [draft, step, loaded, draftId, persistDraft])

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
    const condition = draft.conditionId ? conditionLabel(draft.conditionId, locale) : undefined

    const res = await fetch('/api/auction/listings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draftId,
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

  const saveLabel =
    saveStatus === 'saving'
      ? t('auction.draft.saving')
      : saveStatus === 'saved'
        ? t('auction.draft.saved')
        : saveStatus === 'error'
          ? t('auction.draft.saveError')
          : ''

  return (
    <div className="max-w-2xl">
      <AuctionBetaActionNotice />
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-xs">
        <Link href="/profil/aukcio/piszkozataim" className="text-violet-600 dark:text-violet-300 font-medium hover:underline">
          {t('auction.draft.myDrafts')}
        </Link>
        {saveLabel && (
          <span
            className={
              saveStatus === 'error' ? 'text-red-600' : saveStatus === 'saved' ? 'text-green-700 dark:text-green-400' : 'text-muted'
            }
          >
            {saveLabel}
          </span>
        )}
      </div>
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

      {!loaded && !error && <p className="text-sm text-muted">{t('auction.draft.loading')}</p>}

      {loaded && step === 0 && (
        <section className="space-y-4">
          <AuctionImageUploader
            images={draft.images}
            onChange={(images) => setDraft((d) => ({ ...d, images }))}
            onBusyChange={setUploadBusy}
          />
        </section>
      )}

      {loaded && step === 1 && (
        <AuctionListingProductStep
          draft={draft}
          setDraft={(action) =>
            setDraft((d) => ({
              ...d,
              ...(typeof action === 'function' ? action(d) : action),
            }))
          }
          imageUrls={orderedUrls}
          imageFingerprint={fpSlots(draft.images)}
          autoRunVision
        />
      )}

      {loaded && step === 2 && (
        <section className="space-y-3">
          <Field label="Kikiáltási ár (Ft)" value={String(draft.startPriceHuf)} onChange={(v) => setDraft((d) => ({ ...d, startPriceHuf: Number(v) }))} />
          <Field label="Min. eladási ár (Ft)" value={draft.reservePriceHuf} onChange={(v) => setDraft((d) => ({ ...d, reservePriceHuf: v }))} />
          <Field label="Licitlépcső (Ft)" value={draft.bidIncrementHuf} onChange={(v) => setDraft((d) => ({ ...d, bidIncrementHuf: v }))} />
          <Field label="Azonnali vétel (Ft)" value={draft.buyNowPriceHuf} onChange={(v) => setDraft((d) => ({ ...d, buyNowPriceHuf: v }))} />
          <Field label="Időtartam (nap)" value={String(draft.durationDays)} onChange={(v) => setDraft((d) => ({ ...d, durationDays: Number(v) }))} />
        </section>
      )}

      {loaded && step === 3 && (
        <section className="space-y-3">
          <p className="text-sm text-muted">{t('auction.draft.shippingHint')}</p>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.sellerOffersFreeShipping}
              onChange={(e) => setDraft((d) => ({ ...d, sellerOffersFreeShipping: e.target.checked }))}
            />
            {t('auction.draft.freeShippingSeller')}
          </label>
          <Field label={t('auction.draft.shippingLabel')} value={draft.shippingNote} onChange={(v) => setDraft((d) => ({ ...d, shippingNote: v }))} multiline />
        </section>
      )}

      {loaded && step === 4 && (
        <section className="rounded-2xl border border-violet-500/20 p-6 space-y-3 text-sm">
          <h3 className="font-bold text-lg">{draft.title || '—'}</h3>
          {orderedUrls.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {orderedUrls.map((url, i) => (
                <div key={url} className="relative h-20 w-20 shrink-0 rounded-lg overflow-hidden border border-[var(--border)]">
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
          <p>
            Kikiáltás: {draft.startPriceHuf.toLocaleString('hu-HU')} Ft · {draft.durationDays} nap
          </p>
          <p>{orderedUrls.length} fotó</p>
          {error && <p className="text-red-600">{error}</p>}
        </section>
      )}

      {error && step !== 4 && <p className="text-red-600 text-sm mt-4">{error}</p>}

      {loaded && (
        <div className="flex gap-3 mt-8">
          {step > 0 && (
            <button type="button" onClick={() => setStep((s) => s - 1)} className="px-4 py-2 rounded-xl border">
              {t('auction.draft.back')}
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={nextStep}
              disabled={step === 0 && !photosStepReady()}
              className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold disabled:opacity-50"
            >
              {t('auction.draft.next')}
            </button>
          ) : (
            <button type="button" onClick={publish} className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold">
              {t('auction.draft.publish')}
            </button>
          )}
        </div>
      )}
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