'use client'

import Image from 'next/image'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AuctionImageUploader,
  type AuctionImageSlot,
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
  AUCTION_CREATE_DRAFT_KEY,
  buildAuctionCreateDraftSnapshot,
  clearAuctionPublishIdempotencyKey,
  hydrateAuctionImageSlots,
  readAuctionCreateWizardStep,
  readOrCreateAuctionPublishIdempotencyKey,
} from '@/lib/auction-create-local-draft'
import { wizardStepFromSearch, writeWizardStepUrl } from '@/lib/auction-create-wizard-history'
import type { AuctionSaleMode } from '@/lib/auction-listing-sale-mode'
import {
  AuctionCreateShippingStep,
  shippingKeysToOffered,
} from '@/components/auction/AuctionCreateShippingStep'
import type { MarketplaceShippingCatalog } from '@/lib/shipping/marketplace-shipping-catalog'
import { computeShippingFeeHuf } from '@/lib/shipping/free-shipping-rules'
import { deliveryMethodKey } from '@/lib/shipping/marketplace-delivery'
import {
  auctionWizardImageDisplaySrc,
  listAuctionWizardReadyImages,
} from '@/lib/auction-create-preview-images'
import {
  auctionListingCreateErrorTarget,
  validateAuctionListingProductFields,
  type AuctionListingProductField,
  type AuctionListingProductFieldErrors,
} from '@/lib/auction-listing-product-validation'
import { useAuctionListingVisionAuto } from '@/hooks/useAuctionListingVisionAuto'

const STEPS = ['Fotók', 'Termék', 'Aukció', 'Szállítás', 'Előnézet'] as const

type Draft = ListingProductDraft & {
  images: AuctionImageSlot[]
  saleMode: AuctionSaleMode
  startPriceHuf: number
  fixedPriceHuf: number
  bidIncrementHuf: string
  durationDays: number
  shippingNote: string
  shippingMethodKeys: string[]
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
  saleMode: 'auction',
  startPriceHuf: 1000,
  fixedPriceHuf: 1000,
  bidIncrementHuf: '',
  durationDays: 7,
  shippingNote: '',
  shippingMethodKeys: [],
})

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
    images: hydrateAuctionImageSlots(raw.images),
    colorIds,
    materials: Array.isArray(raw.materials) ? (raw.materials as string[]) : [],
    touched: (raw.touched as Record<string, boolean>) ?? {},
    categoryNodeId: typeof raw.categoryNodeId === 'string' ? raw.categoryNodeId : '',
    conditionId: typeof raw.conditionId === 'string' ? raw.conditionId : '',
    customSize: typeof raw.customSize === 'string' ? raw.customSize : '',
    productModel: typeof raw.productModel === 'string' ? raw.productModel : '',
    aiSellerHint: typeof raw.aiSellerHint === 'string' ? raw.aiSellerHint : '',
    saleMode: raw.saleMode === 'fixed_price' ? 'fixed_price' : 'auction',
    fixedPriceHuf:
      typeof raw.fixedPriceHuf === 'number'
        ? raw.fixedPriceHuf
        : typeof raw.startPriceHuf === 'number' && raw.saleMode === 'fixed_price'
          ? (raw.startPriceHuf as number)
          : 1000,
    aiVisionCache:
      raw.aiVisionCache && typeof raw.aiVisionCache === 'object'
        ? (raw.aiVisionCache as Draft['aiVisionCache'])
        : undefined,
    shippingMethodKeys: Array.isArray(raw.shippingMethodKeys)
      ? (raw.shippingMethodKeys as string[])
      : [],
  }
}

export function CreateAuctionWizard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t, locale } = useLocale()
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [uploadBusy, setUploadBusy] = useState(false)
  const [shippingCatalog, setShippingCatalog] = useState<MarketplaceShippingCatalog | null>(null)
  const [brokenPreviewImageIds, setBrokenPreviewImageIds] = useState<Set<string>>(() => new Set())
  const [productFieldErrors, setProductFieldErrors] = useState<AuctionListingProductFieldErrors>({})
  const [productFocusField, setProductFocusField] = useState<AuctionListingProductField | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [productDataReviewConfirmed, setProductDataReviewConfirmed] = useState(false)
  useEffect(() => {
    setProductDataReviewConfirmed(false)
  }, [draft.aiVisionCache?.fingerprint])
  const publishInFlightRef = useRef(false)
  const draftReadyRef = useRef(false)
  const skipHistoryWriteRef = useRef(false)
  const bootOnceRef = useRef(false)
  const stepRef = useRef(0)
  stepRef.current = step

  useEffect(() => {
    if (step !== 4 || shippingCatalog) return
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/shipping/marketplace-catalog?country=HU')
        if (!res.ok) return
        const data = (await res.json()) as MarketplaceShippingCatalog
        if (!cancelled) setShippingCatalog(data)
      } catch {
        /* preview fee optional */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [step, shippingCatalog])

  useEffect(() => {
    if (bootOnceRef.current) return
    bootOnceRef.current = true
    let cancelled = false
    try {
      if (searchParams.get('new') === '1') {
        localStorage.removeItem(AUCTION_CREATE_DRAFT_KEY)
        setDraft(emptyDraft())
        setStep(0)
        draftReadyRef.current = true
        writeWizardStepUrl(0, 'replace')
        return
      }

      const raw = localStorage.getItem(AUCTION_CREATE_DRAFT_KEY)
      let restoredStep = wizardStepFromSearch(window.location.search)
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>
        if (!cancelled) setDraft(migrateDraft(parsed))
        const fromStore = readAuctionCreateWizardStep(parsed)
        if (restoredStep === 0 && fromStore > 0) restoredStep = fromStore
      }
      if (!cancelled) {
        setStep(restoredStep)
        writeWizardStepUrl(restoredStep, 'replace')
      }
    } catch {
      /* ignore */
    } finally {
      if (!cancelled) draftReadyRef.current = true
    }
    return () => {
      cancelled = true
    }
  }, [router, searchParams])

  useEffect(() => {
    const onPopState = () => {
      skipHistoryWriteRef.current = true
      const next = wizardStepFromSearch(window.location.search)
      setStep(next)
      window.setTimeout(() => {
        skipHistoryWriteRef.current = false
      }, 0)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (!draftReadyRef.current || skipHistoryWriteRef.current) return
    writeWizardStepUrl(step, 'replace')
  }, [step])

  useEffect(() => {
    if (!draftReadyRef.current) return
    const timer = setTimeout(() => {
      try {
        const toSave = buildAuctionCreateDraftSnapshot(draft, stepRef.current)
        localStorage.setItem(AUCTION_CREATE_DRAFT_KEY, JSON.stringify(toSave))
      } catch {
        /* quota */
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [draft, step])

  const orderedUrls = draft.images.filter((i) => i.url).map((i) => i.url!)
  const { aiBusy: visionBusy, aiError: visionError } = useAuctionListingVisionAuto({
    imageUrls: orderedUrls,
    draft,
    setDraft: (action) =>
      setDraft((d) => ({
        ...d,
        ...(typeof action === 'function' ? action(d) : action),
      })),
  })
  const readyPreviewImages = useMemo(
    () => listAuctionWizardReadyImages(draft.images),
    [draft.images]
  )

  useEffect(() => {
    setBrokenPreviewImageIds(new Set())
  }, [draft.images])

  function photosStepReady() {
    return (
      countReadyAuctionImages(draft.images) >= AUCTION_MIN_PHOTOS &&
      !hasPendingAuctionUploads(draft.images) &&
      !uploadBusy
    )
  }

  function productValidationMessages() {
    return {
      titleRequired: t('auction.listing.needTitle'),
      descriptionRequired: t('auction.listing.needDescription'),
    }
  }

  function runProductStepValidation(): boolean {
    const result = validateAuctionListingProductFields({
      title: draft.title,
      description: draft.description,
      messages: productValidationMessages(),
    })
    if (result.ok) {
      setProductFieldErrors({})
      setProductFocusField(null)
      return true
    }
    setProductFieldErrors(result.fieldErrors)
    setProductFocusField(result.firstInvalidField)
    return false
  }

  function resolvedSize(): string | undefined {
    if (!draft.size) return undefined
    if (draft.size === '_custom') return draft.customSize.trim() || undefined
    if (draft.size === '_one_size') return locale === 'en' ? 'One size' : 'Egy méret'
    return draft.size
  }

  async function publish() {
    if (publishInFlightRef.current || publishing) return
    setError('')
    if (!photosStepReady()) {
      setError(t('auction.upload.publishNeedPhotos'))
      setStep(0)
      return
    }
    if (!runProductStepValidation()) {
      setStep(1)
      writeWizardStepUrl(1, 'replace')
      return
    }
    if (draft.shippingMethodKeys.length === 0) {
      setError('shipping_methods_required')
      setStep(3)
      return
    }
    const color =
      draft.colorIds.length > 0 ? draft.colorIds.map((id) => colorLabel(id, locale)).join(', ') : undefined
    const material = draft.materials.length ? draft.materials.join(', ') : undefined
    const condition =
      draft.conditionId ? conditionLabel(draft.conditionId, locale) : undefined

    publishInFlightRef.current = true
    setPublishing(true)
    const publishIdempotencyKey = readOrCreateAuctionPublishIdempotencyKey()
    let res: Response
    try {
      res = await fetch('/api/auction/listings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': publishIdempotencyKey,
      },
      body: JSON.stringify({
        title: draft.title.trim(),
        description: draft.description.trim(),
        saleMode: draft.saleMode,
        ...(draft.saleMode === 'fixed_price'
          ? { fixedPriceHuf: draft.fixedPriceHuf }
          : {
              startPriceHuf: draft.startPriceHuf,
              durationDays: draft.durationDays,
              bidIncrementHuf: draft.bidIncrementHuf ? Number(draft.bidIncrementHuf) : undefined,
            }),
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
          note: draft.shippingNote || undefined,
          offeredDeliveryMethods: shippingKeysToOffered(draft.shippingMethodKeys),
        },
        aiLearning: draft.aiVisionCache
          ? {
              imageFingerprint: draft.aiVisionCache.fingerprint,
              suggestion: draft.aiVisionCache.suggestion,
              productDataReviewConfirmed,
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
    } catch {
      publishInFlightRef.current = false
      setPublishing(false)
      setError('publish_failed')
      return
    }
    let data: {
      error?: string
      wizardStep?: number
      field?: AuctionListingProductField
      listing?: { id: string }
    }
    try {
      data = await res.json()
    } catch {
      publishInFlightRef.current = false
      setPublishing(false)
      setError('publish_failed')
      return
    }
    publishInFlightRef.current = false
    setPublishing(false)
    if (!res.ok) {
      const code = data.error ?? 'publish_failed'
      const target =
        typeof data.wizardStep === 'number'
          ? { wizardStep: data.wizardStep, field: data.field }
          : auctionListingCreateErrorTarget(code)
      if (target) {
        setStep(target.wizardStep)
        writeWizardStepUrl(target.wizardStep, 'replace')
        if (target.field) {
          const msgs = productValidationMessages()
          setProductFieldErrors({
            [target.field]:
              target.field === 'title' ? msgs.titleRequired : msgs.descriptionRequired,
          })
          setProductFocusField(target.field)
        }
      }
      if (code === 'listing_title_required') setError(t('auction.listing.needTitle'))
      else if (code === 'listing_description_required') setError(t('auction.listing.needDescription'))
      else if (code === 'shipping_methods_required') setError('Válassz legalább egy szállítási módot.')
      else setError(code)
      return
    }
    localStorage.removeItem(AUCTION_CREATE_DRAFT_KEY)
    clearAuctionPublishIdempotencyKey()
    router.push(`/auction/${data.listing?.id ?? ''}`)
  }

  function normalizeImagesForDisplay(images: AuctionImageSlot[]): AuctionImageSlot[] {
    return images.map((s) => {
      if (!s.url) return s
      const keepBlobPreview = s.localPreview?.startsWith('blob:')
      return {
        ...s,
        localPreview: keepBlobPreview ? s.localPreview : s.url,
        status: 'done' as const,
        progress: 100,
      }
    })
  }

  function goToStep(target: number, history: 'push' | 'none' = 'push') {
    if (target < 0 || target >= STEPS.length) return
    if (target > step) {
      for (let s = step; s < target; s++) {
        if (s === 0 && !photosStepReady()) {
          setError(t('auction.upload.stepBlocked'))
          return
        }
        if (s === 1 && !runProductStepValidation()) {
          if (target !== 1) {
            setStep(1)
            writeWizardStepUrl(1, history === 'push' ? 'push' : 'replace')
          }
          return
        }
      }
    }
    setError('')
    if (target === step) return
    if (target === 0) {
      setDraft((d) => ({ ...d, images: normalizeImagesForDisplay(d.images) }))
    }
    setStep(target)
    if (history === 'push') writeWizardStepUrl(target, 'push')
  }

  function nextStep() {
    if (step === 1 && !runProductStepValidation()) return
    if (step === 3 && draft.shippingMethodKeys.length === 0) {
      setError('Válassz legalább egy szállítási módot.')
      return
    }
    goToStep(step + 1, 'push')
  }

  const merchandiseHuf =
    draft.saleMode === 'fixed_price' ? draft.fixedPriceHuf : draft.startPriceHuf
  const shippingPreview = useMemo(() => {
    const shopFreeWouldApply =
      computeShippingFeeHuf({
        channel: 'shop',
        merchandiseTotalHuf: merchandiseHuf,
        countryCode: 'HU',
      }) === 0
    const lines: Array<{ label: string; feeHuf: number }> = []
    if (shippingCatalog) {
      for (const key of draft.shippingMethodKeys) {
        const opt = shippingCatalog.options.find(
          (o) => o.active && deliveryMethodKey(o.carrierId, o.kind) === key
        )
        if (opt?.feeHuf != null) {
          lines.push({
            label: `${opt.carrierLabel} – ${opt.kindLabel}`,
            feeHuf: opt.feeHuf,
          })
        }
      }
    }
    const fees = lines.map((l) => l.feeHuf)
    return {
      lines,
      minFeeHuf: fees.length ? Math.min(...fees) : null,
      maxFeeHuf: fees.length ? Math.max(...fees) : null,
      shopFreeWouldApply,
    }
  }, [draft.shippingMethodKeys, merchandiseHuf, shippingCatalog])

  function switchSaleMode(mode: AuctionSaleMode) {
    setDraft((d) => {
      if (d.saleMode === mode) return d
      if (mode === 'auction') {
        return {
          ...d,
          saleMode: 'auction',
          fixedPriceHuf: 0,
          startPriceHuf:
            d.fixedPriceHuf > 0 ? d.fixedPriceHuf : d.startPriceHuf > 0 ? d.startPriceHuf : 1000,
        }
      }
      return {
        ...d,
        saleMode: 'fixed_price',
        bidIncrementHuf: '',
        startPriceHuf: d.fixedPriceHuf > 0 ? d.fixedPriceHuf : d.startPriceHuf,
        fixedPriceHuf: d.fixedPriceHuf > 0 ? d.fixedPriceHuf : d.startPriceHuf,
      }
    })
  }

  function backStep() {
    if (step <= 0) return
    if (window.history.length > 1) {
      window.history.back()
      return
    }
    goToStep(step - 1, 'none')
  }

  return (
    <div className="max-w-2xl">
      <AuctionBetaActionNotice />
      <ol className="flex flex-wrap gap-2 mb-8 text-xs font-medium" aria-label="Feltöltő lépések">
        {STEPS.map((label, i) => {
          const current = i === step
          const done = i < step
          const clickable = done
          return (
            <li key={label}>
              {clickable ? (
                <button
                  type="button"
                  onClick={() => goToStep(i, 'push')}
                  className={`px-3 py-1 rounded-full transition-colors ${
                    current ? 'bg-violet-600 text-white' : 'bg-[var(--border)] text-foreground hover:bg-violet-500/15'
                  }`}
                >
                  {i + 1}. {label}
                </button>
              ) : (
                <span
                  className={`inline-block px-3 py-1 rounded-full ${
                    current ? 'bg-violet-600 text-white' : 'bg-[var(--border)] text-muted'
                  }`}
                  aria-current={current ? 'step' : undefined}
                >
                  {i + 1}. {label}
                </span>
              )}
            </li>
          )
        })}
      </ol>

      {step === 0 && (
        <section className="space-y-4">
          <AuctionImageUploader
            images={draft.images}
            onChange={(images) => setDraft((d) => ({ ...d, images }))}
            onBusyChange={setUploadBusy}
          />
          {visionBusy && (
            <p className="text-sm text-muted">{t('auction.listing.aiRunning')}</p>
          )}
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
          fieldErrors={productFieldErrors}
          focusField={productFocusField}
          onClearFieldError={(field) => {
            setProductFieldErrors((prev) => {
              if (!prev[field]) return prev
              const next = { ...prev }
              delete next[field]
              return next
            })
          }}
          aiBusy={visionBusy}
          aiError={visionError}
        />
      )}

      {step === 2 && (
        <section className="space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Eladás típusa</legend>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="radio"
                name="saleMode"
                checked={draft.saleMode === 'auction'}
                onChange={() => switchSaleMode('auction')}
              />
              Aukció (licitkör)
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="radio"
                name="saleMode"
                checked={draft.saleMode === 'fixed_price'}
                onChange={() => switchSaleMode('fixed_price')}
              />
              Fix áras eladás
            </label>
          </fieldset>
          {draft.saleMode === 'auction' ? (
            <>
              <Field
                label="Kikiáltási ár (Ft) – legalacsonyabb érvényes licit"
                value={String(draft.startPriceHuf)}
                onChange={(v) => setDraft((d) => ({ ...d, startPriceHuf: Number(v) }))}
              />
              <Field
                label="Licitlépcső (Ft, opcionális)"
                value={draft.bidIncrementHuf}
                onChange={(v) => setDraft((d) => ({ ...d, bidIncrementHuf: v }))}
              />
              <Field
                label="Időtartam (nap)"
                value={String(draft.durationDays)}
                onChange={(v) => setDraft((d) => ({ ...d, durationDays: Number(v) }))}
              />
            </>
          ) : (
            <Field
              label="Eladási ár (Ft)"
              value={String(draft.fixedPriceHuf)}
              onChange={(v) => setDraft((d) => ({ ...d, fixedPriceHuf: Number(v) }))}
            />
          )}
        </section>
      )}

      {step === 3 && (
        <AuctionCreateShippingStep
          selectedKeys={draft.shippingMethodKeys}
          onSelectedKeysChange={(shippingMethodKeys) =>
            setDraft((d) => ({ ...d, shippingMethodKeys }))
          }
          note={draft.shippingNote}
          onNoteChange={(shippingNote) => setDraft((d) => ({ ...d, shippingNote }))}
          onCatalogLoaded={setShippingCatalog}
        />
      )}

      {step === 4 && (
        <section className="rounded-2xl border border-violet-500/20 p-6 space-y-3 text-sm">
          <h3 className="font-bold text-lg">{draft.title || '—'}</h3>
          {readyPreviewImages.length > 0 && (
            <div className="space-y-2">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {readyPreviewImages.map((slot, i) => {
                  const src = auctionWizardImageDisplaySrc(slot)
                  const broken = brokenPreviewImageIds.has(slot.id)
                  return (
                    <div
                      key={slot.id}
                      className="relative h-20 w-20 shrink-0 rounded-lg overflow-hidden border border-[var(--border)]"
                    >
                      {src && !broken && (
                        <Image
                          src={src}
                          alt=""
                          fill
                          className="object-cover"
                          sizes="80px"
                          unoptimized
                          onError={() =>
                            setBrokenPreviewImageIds((prev) => new Set(prev).add(slot.id))
                          }
                        />
                      )}
                      {broken && (
                        <div className="absolute inset-0 flex items-center justify-center bg-red-950/40 text-[9px] text-center text-red-100 px-1">
                          Hiányzik
                        </div>
                      )}
                      {i === 0 && (
                        <span className="absolute bottom-0 inset-x-0 bg-violet-600/90 text-[9px] text-center text-white py-0.5">
                          {t('auction.upload.cover')}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
              {brokenPreviewImageIds.size > 0 && (
                <ul className="text-xs text-red-600 space-y-0.5">
                  {readyPreviewImages
                    .map((slot, i) => ({ slot, index: i + 1 }))
                    .filter(({ slot }) => brokenPreviewImageIds.has(slot.id))
                    .map(({ slot, index }) => (
                      <li key={slot.id}>
                        A {index}. fotó nem tölthető be ({slot.url ?? 'ismeretlen URL'}) – töltsd
                        fel újra a Fotók lépésen.
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
          <p className="text-muted whitespace-pre-wrap">{draft.description}</p>
          {draft.saleMode === 'fixed_price' ? (
            <p>Fix ár: {draft.fixedPriceHuf.toLocaleString('hu-HU')} Ft</p>
          ) : (
            <p>
              Aukció · Kikiáltás: {draft.startPriceHuf.toLocaleString('hu-HU')} Ft ·{' '}
              {draft.durationDays} nap
              {draft.bidIncrementHuf ? ` · lépcső: ${draft.bidIncrementHuf} Ft` : ''}
            </p>
          )}
          <p>{readyPreviewImages.length} fotó</p>
          {shippingPreview.lines.length > 0 && (
            <div className="rounded-xl border border-[var(--border)] p-3 space-y-1">
              <p className="font-semibold text-foreground">Szállítás (a vevő fizeti, fizetés előtt)</p>
              <ul className="text-muted space-y-0.5">
                {shippingPreview.lines.map((line) => (
                  <li key={line.label}>
                    {line.label}: {line.feeHuf.toLocaleString('hu-HU')} Ft
                  </li>
                ))}
              </ul>
              {shippingPreview.minFeeHuf != null && shippingPreview.lines.length > 1 && (
                <p className="text-xs text-muted">
                  Összesen a vevőnek: termék +{' '}
                  {shippingPreview.minFeeHuf.toLocaleString('hu-HU')}–
                  {shippingPreview.maxFeeHuf!.toLocaleString('hu-HU')} Ft szállítás.
                </p>
              )}
              {shippingPreview.shopFreeWouldApply && (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  A webshopban ez az ár ingyenes szállítást adna – a piactéren a szállítási díj ettől függetlenül
                  külön fizetendő.
                </p>
              )}
            </div>
          )}
          {error && <p className="text-red-600">{error}</p>}
          {draft.aiVisionCache && (
            <label className="flex items-start gap-3 mt-4 p-3 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] cursor-pointer">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 shrink-0 accent-violet-600"
                checked={productDataReviewConfirmed}
                onChange={(e) => setProductDataReviewConfirmed(e.target.checked)}
              />
              <span className="text-sm text-foreground">
                <span className="font-medium block">{t('auction.listing.productDataReviewConfirm')}</span>
                <span className="text-muted text-xs mt-1 block">
                  {t('auction.listing.productDataReviewConfirmHint')}
                </span>
              </span>
            </label>
          )}
        </section>
      )}

      {error && step !== 4 && <p className="text-red-600 text-sm mt-4">{error}</p>}

      <div className="flex gap-3 mt-8">
        {step > 0 && (
          <button type="button" onClick={backStep} className="px-4 py-2 rounded-xl border">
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
          <button
            type="button"
            onClick={publish}
            disabled={publishing}
            className="px-4 py-2 rounded-xl bg-violet-600 text-white font-semibold disabled:opacity-60"
          >
            {publishing ? 'Közzététel…' : 'Közzététel'}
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