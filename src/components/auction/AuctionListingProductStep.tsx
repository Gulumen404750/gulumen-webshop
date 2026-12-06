'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type {
  AuctionListingProductField,
  AuctionListingProductFieldErrors,
} from '@/lib/auction-listing-product-validation'
import { Sparkles, ChevronRight, AlertCircle } from 'lucide-react'
import { useLocale } from '@/context/LocaleContext'
import { AuctionPickerSheet, PickerRowButton } from '@/components/auction/AuctionPickerSheet'
import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import {
  AUCTION_COLORS,
  AUCTION_MATERIALS,
  AUCTION_CONDITIONS,
  colorLabel,
  conditionById,
  conditionLabel,
  sizeDisplay,
  sizesForProfile,
  type ColorOption,
} from '@/lib/auction-listing-taxonomy'
import type { TaxonomyNodeDto } from '@/lib/auction-taxonomy-service'
import { fingerprintImageUrls } from '@/lib/auction-vision-fingerprint'

export type ListingProductDraft = {
  title: string
  description: string
  category: string
  subcategory: string
  categoryNodeId: string
  brand: string
  productModel: string
  size: string
  customSize: string
  colorIds: string[]
  materials: string[]
  conditionId: string
  defects: string
  aiSellerHint: string
  touched: Record<string, boolean>
  aiVisionCache?: {
    fingerprint: string
    suggestion: ListingVisionSuggestion
    analyzedAt: string
  }
}

type PickerKind = 'category' | 'brand' | 'size' | 'colors' | 'materials' | 'condition' | null

type TaxonomyPayload = {
  tree: TaxonomyNodeDto[]
  brands: string[]
}

function flattenLeaves(nodes: TaxonomyNodeDto[], trail: TaxonomyNodeDto[] = []): { node: TaxonomyNodeDto; trail: TaxonomyNodeDto[] }[] {
  const out: { node: TaxonomyNodeDto; trail: TaxonomyNodeDto[] }[] = []
  for (const n of nodes) {
    const next = [...trail, n]
    if (n.children.length === 0) out.push({ node: n, trail: next })
    else out.push(...flattenLeaves(n.children, next))
  }
  return out
}

function sortAiFirst(list: string[], preferred: string[]): string[] {
  const keys = preferred.map((p) => p.toLowerCase()).filter(Boolean)
  const picked: string[] = []
  for (const k of keys) {
    const hit = list.find((x) => x.toLowerCase() === k)
    if (hit && !picked.includes(hit)) picked.push(hit)
  }
  for (const item of list) {
    if (!picked.includes(item)) picked.push(item)
  }
  for (const k of preferred) {
    if (k && !picked.some((x) => x.toLowerCase() === k.toLowerCase())) picked.unshift(k)
  }
  return picked
}

function findNodeProfile(tree: TaxonomyNodeDto[], nodeId: string): string | null {
  for (const n of tree) {
    if (n.id === nodeId) return n.sizeProfile
    if (n.children.length) {
      const inner = findNodeProfile(n.children, nodeId)
      if (inner) return inner
    }
  }
  return null
}

export function AuctionListingProductStep({
  draft,
  setDraft,
  imageUrls,
  fieldErrors,
  focusField,
  onClearFieldError,
}: {
  draft: ListingProductDraft
  setDraft: React.Dispatch<React.SetStateAction<ListingProductDraft>>
  imageUrls: string[]
  fieldErrors?: AuctionListingProductFieldErrors
  focusField?: AuctionListingProductField | null
  onClearFieldError?: (field: AuctionListingProductField) => void
}) {
  const { t, locale } = useLocale()
  const [taxonomy, setTaxonomy] = useState<TaxonomyPayload | null>(null)
  const [picker, setPicker] = useState<PickerKind>(null)
  const [pickerSearch, setPickerSearch] = useState('')
  const [aiBusy, setAiBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const titleInputRef = useRef<HTMLInputElement>(null)
  const descriptionInputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!focusField) return
    const frame = requestAnimationFrame(() => {
      if (focusField === 'title') titleInputRef.current?.focus()
      if (focusField === 'description') descriptionInputRef.current?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [focusField, fieldErrors])

  const loadTaxonomy = useCallback(async () => {
    const res = await fetch(`/api/auction/taxonomy?locale=${locale}`)
    const data = (await res.json()) as TaxonomyPayload
    setTaxonomy(data)
  }, [locale])

  useEffect(() => {
    void loadTaxonomy()
  }, [loadTaxonomy])

  const leaves = useMemo(() => (taxonomy?.tree ? flattenLeaves(taxonomy.tree) : []), [taxonomy])
  const sizeProfile = draft.categoryNodeId
    ? findNodeProfile(taxonomy?.tree ?? [], draft.categoryNodeId)
    : null
  const sizeOptions = sizesForProfile(sizeProfile)
  const aiSuggest = draft.aiVisionCache?.suggestion
  const brandOptions = useMemo(
    () => sortAiFirst(taxonomy?.brands ?? [], [aiSuggest?.brand ?? '', draft.brand].filter(Boolean)),
    [taxonomy?.brands, aiSuggest?.brand, draft.brand]
  )
  const materialOptions = useMemo(
    () => sortAiFirst([...AUCTION_MATERIALS], aiSuggest?.materials ?? draft.materials),
    [aiSuggest?.materials, draft.materials]
  )
  const colorOptions = useMemo(() => {
    const preferred = aiSuggest?.colorIds ?? draft.colorIds
    return [...AUCTION_COLORS].sort((a, b) => {
      const pa = preferred.includes(a.id) ? 0 : 1
      const pb = preferred.includes(b.id) ? 0 : 1
      return pa - pb
    })
  }, [aiSuggest?.colorIds, draft.colorIds])

  const selectedCategoryLabel = useMemo(() => {
    const hit = leaves.find((l) => l.node.id === draft.categoryNodeId)
    if (!hit) return draft.category ? `${draft.category} → ${draft.subcategory}` : ''
    return hit.trail.map((n) => n.label).join(' → ')
  }, [leaves, draft.categoryNodeId, draft.category, draft.subcategory])

  function markTouched(field: string) {
    setDraft((d) => ({ ...d, touched: { ...d.touched, [field]: true } }))
  }

  function applySuggestion(s: ListingVisionSuggestion, fingerprint: string) {
    setDraft((d) => {
      const touched = d.touched
      const next = { ...d }
      if (!touched.title && s.title) next.title = s.title
      if (!touched.description && s.description) next.description = s.description
      if (!touched.brand && s.brand) next.brand = s.brand
      if (!touched.productModel && s.productModel) next.productModel = s.productModel
      if (!touched.size && s.size) next.size = s.size
      if (!touched.colorIds && s.colorIds?.length) next.colorIds = s.colorIds
      if (!touched.materials && s.materials?.length) next.materials = s.materials
      if (!touched.conditionId && s.conditionId) next.conditionId = s.conditionId
      if (!touched.defects && s.defects) next.defects = s.defects
      if (!touched.categoryNodeId && s.categoryNodeId) {
        next.categoryNodeId = s.categoryNodeId
        const leaf = leaves.find((l) => l.node.id === s.categoryNodeId)
        if (leaf) {
          next.category = leaf.trail[0]?.label ?? ''
          next.subcategory = leaf.node.label
        }
      }
      next.aiVisionCache = { fingerprint, suggestion: s, analyzedAt: new Date().toISOString() }
      return next
    })
  }

  async function runAiRecognition() {
    setAiError('')
    if (imageUrls.length === 0) {
      setAiError(t('auction.listing.aiNeedPhotos'))
      return
    }
    const fingerprint = fingerprintImageUrls(imageUrls)
    if (draft.aiVisionCache?.fingerprint === fingerprint) {
      applySuggestion(draft.aiVisionCache.suggestion, fingerprint)
      return
    }
    setAiBusy(true)
    try {
      const res = await fetch('/api/me/auction/vision/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageUrls,
          sellerHint: draft.aiSellerHint || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        const key = `auction.listing.aiError.${data.error ?? 'failed'}`
        const translated = t(key)
        setAiError(data.message ?? (translated !== key ? translated : t('auction.listing.aiError.failed')))
        return
      }
      applySuggestion(data.suggestion as ListingVisionSuggestion, data.fingerprint ?? fingerprint)
    } catch {
      setAiError(t('auction.listing.aiError.failed'))
    } finally {
      setAiBusy(false)
    }
  }

  const reviewFields = draft.aiVisionCache?.suggestion.reviewFields ?? []

  return (
    <div className="space-y-4 pb-4">
      <button
        type="button"
        onClick={runAiRecognition}
        disabled={aiBusy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-md disabled:opacity-60"
      >
        <Sparkles className="h-4 w-4" aria-hidden />
        {aiBusy ? t('auction.listing.aiRunning') : t('auction.listing.aiRecognize')}
      </button>

      <label className="block text-sm">
        {t('auction.listing.aiHintLabel')}
        <textarea
          className="mt-1 w-full rounded-lg border bg-background px-2 py-1.5 text-sm min-h-[56px]"
          value={draft.aiSellerHint}
          onChange={(e) => setDraft((d) => ({ ...d, aiSellerHint: e.target.value }))}
          placeholder={t('auction.listing.aiHintPlaceholder')}
        />
      </label>

      {aiError && (
        <p className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          {aiError}
        </p>
      )}

      {reviewFields.length > 0 && (
        <p className="text-xs text-muted rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2">
          {t('auction.listing.aiReview')}: {reviewFields.join(', ')}
        </p>
      )}

      <TextField
        label={t('auction.listing.title')}
        value={draft.title}
        error={fieldErrors?.title}
        inputRef={titleInputRef}
        onChange={(v) => {
          markTouched('title')
          onClearFieldError?.('title')
          setDraft((d) => ({ ...d, title: v }))
        }}
        multiline={false}
      />
      <TextField
        label={t('auction.listing.description')}
        value={draft.description}
        error={fieldErrors?.description}
        inputRef={descriptionInputRef}
        onChange={(v) => {
          markTouched('description')
          onClearFieldError?.('description')
          setDraft((d) => ({ ...d, description: v }))
        }}
        multiline
      />

      <SelectTrigger
        label={t('auction.listing.category')}
        value={selectedCategoryLabel || t('auction.listing.choose')}
        onOpen={() => {
          setPicker('category')
          setPickerSearch('')
        }}
      />

      <SelectTrigger
        label={t('auction.listing.brand')}
        value={draft.brand || t('auction.listing.choose')}
        onOpen={() => {
          setPicker('brand')
          setPickerSearch('')
        }}
      />

      {sizeProfile !== 'none' && (
        <SelectTrigger
          label={t('auction.listing.size')}
          value={
            draft.size === '_custom'
              ? draft.customSize || t('auction.listing.customSize')
              : draft.size
                ? sizeDisplay(draft.size, locale)
                : t('auction.listing.choose')
          }
          onOpen={() => {
            setPicker('size')
            setPickerSearch('')
          }}
        />
      )}

      <SelectTrigger
        label={t('auction.listing.colors')}
        value={
          draft.colorIds.length
            ? draft.colorIds.map((id) => colorLabel(id, locale)).join(', ')
            : t('auction.listing.choose')
        }
        onOpen={() => setPicker('colors')}
      />

      <SelectTrigger
        label={t('auction.listing.materials')}
        value={draft.materials.length ? draft.materials.join(', ') : t('auction.listing.choose')}
        onOpen={() => {
          setPicker('materials')
          setPickerSearch('')
        }}
      />

      <SelectTrigger
        label={t('auction.listing.condition')}
        value={
          draft.conditionId
            ? conditionLabel(draft.conditionId, locale)
            : t('auction.listing.choose')
        }
        onOpen={() => setPicker('condition')}
      />

      <TextField
        label={t('auction.listing.defects')}
        value={draft.defects}
        onChange={(v) => {
          markTouched('defects')
          setDraft((d) => ({ ...d, defects: v }))
        }}
        multiline
      />

      <AuctionPickerSheet
        open={picker === 'category'}
        title={t('auction.listing.category')}
        search={pickerSearch}
        onSearchChange={setPickerSearch}
        onClose={() => setPicker(null)}
      >
        {leaves
          .filter((l) => {
            const q = pickerSearch.trim().toLowerCase()
            if (!q) return true
            const path = l.trail.map((n) => n.label).join(' ')
            return path.toLowerCase().includes(q)
          })
          .map(({ node, trail }) => {
            const path = trail.map((n) => n.label).join(' → ')
            return (
              <PickerRowButton
                key={node.id}
                active={draft.categoryNodeId === node.id}
                onClick={() => {
                  markTouched('categoryNodeId')
                  setDraft((d) => ({
                    ...d,
                    categoryNodeId: node.id,
                    category: trail[0]?.label ?? '',
                    subcategory: node.label,
                  }))
                  setPicker(null)
                }}
              >
                <span className="text-xs text-muted">{path}</span>
              </PickerRowButton>
            )
          })}
      </AuctionPickerSheet>

      <AuctionPickerSheet
        open={picker === 'brand'}
        title={t('auction.listing.brand')}
        search={pickerSearch}
        onSearchChange={setPickerSearch}
        onClose={() => setPicker(null)}
      >
        {brandOptions
          .filter((b) => !pickerSearch.trim() || b.toLowerCase().includes(pickerSearch.trim().toLowerCase()))
          .map((b) => (
            <PickerRowButton
              key={b}
              active={draft.brand === b}
              onClick={() => {
                markTouched('brand')
                setDraft((d) => ({ ...d, brand: b }))
                setPicker(null)
              }}
            >
              {b}
            </PickerRowButton>
          ))}
        {pickerSearch.trim() && !brandOptions.some((b) => b.toLowerCase() === pickerSearch.trim().toLowerCase()) && (
          <PickerRowButton
            active={false}
            onClick={() => {
              markTouched('brand')
              setDraft((d) => ({ ...d, brand: pickerSearch.trim() }))
              setPicker(null)
            }}
          >
            {t('auction.listing.addBrand', { name: pickerSearch.trim() })}
          </PickerRowButton>
        )}
      </AuctionPickerSheet>

      <AuctionPickerSheet
        open={picker === 'size'}
        title={t('auction.listing.size')}
        onClose={() => setPicker(null)}
      >
        {sizeOptions.map((s) => (
          <PickerRowButton
            key={s}
            active={draft.size === s}
            onClick={() => {
              markTouched('size')
              setDraft((d) => ({ ...d, size: s }))
              setPicker(null)
            }}
          >
            {sizeDisplay(s, locale)}
          </PickerRowButton>
        ))}
        {draft.size === '_custom' && (
          <input
            className="mx-3 my-2 w-[calc(100%-1.5rem)] rounded-lg border px-2 py-1.5 text-sm bg-background"
            placeholder={t('auction.listing.customSizePlaceholder')}
            value={draft.customSize}
            onChange={(e) => {
              markTouched('size')
              setDraft((d) => ({ ...d, customSize: e.target.value }))
            }}
          />
        )}
      </AuctionPickerSheet>

      <AuctionPickerSheet open={picker === 'colors'} title={t('auction.listing.colors')} onClose={() => setPicker(null)}>
        <div className="grid grid-cols-2 gap-2 px-2">
          {colorOptions.map((c) => (
            <ColorChip
              key={c.id}
              color={c}
              active={draft.colorIds.includes(c.id)}
              locale={locale}
              onToggle={() => {
                markTouched('colorIds')
                setDraft((d) => {
                  const has = d.colorIds.includes(c.id)
                  return {
                    ...d,
                    colorIds: has ? d.colorIds.filter((x) => x !== c.id) : [...d.colorIds, c.id],
                  }
                })
              }}
            />
          ))}
        </div>
      </AuctionPickerSheet>

      <AuctionPickerSheet
        open={picker === 'materials'}
        title={t('auction.listing.materials')}
        search={pickerSearch}
        onSearchChange={setPickerSearch}
        onClose={() => setPicker(null)}
      >
        {materialOptions
          .filter((m) => !pickerSearch.trim() || m.toLowerCase().includes(pickerSearch.trim().toLowerCase()))
          .map((m) => (
          <PickerRowButton
            key={m}
            active={draft.materials.includes(m)}
            onClick={() => {
              markTouched('materials')
              setDraft((d) => {
                const has = d.materials.includes(m)
                return { ...d, materials: has ? d.materials.filter((x) => x !== m) : [...d.materials, m] }
              })
            }}
          >
            {m}
          </PickerRowButton>
        ))}
      </AuctionPickerSheet>

      <AuctionPickerSheet open={picker === 'condition'} title={t('auction.listing.condition')} onClose={() => setPicker(null)}>
        {AUCTION_CONDITIONS.map((c) => (
          <PickerRowButton
            key={c.id}
            active={draft.conditionId === c.id}
            onClick={() => {
              markTouched('conditionId')
              setDraft((d) => ({ ...d, conditionId: c.id }))
              setPicker(null)
            }}
          >
            <span>
              <span className="block font-medium">{locale === 'en' ? c.labelEn : c.labelHu}</span>
              <span className="block text-xs text-muted">{locale === 'en' ? c.hintEn : c.hintHu}</span>
            </span>
          </PickerRowButton>
        ))}
      </AuctionPickerSheet>
    </div>
  )
}

function SelectTrigger({ label, value, onOpen }: { label: string; value: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] px-3 py-2.5 text-left text-sm"
    >
      <span>
        <span className="block text-xs text-muted">{label}</span>
        <span className="font-medium truncate">{value}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
    </button>
  )
}

function TextField({
  label,
  value,
  onChange,
  multiline,
  error,
  inputRef,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  multiline?: boolean
  error?: string
  inputRef?: RefObject<HTMLInputElement | HTMLTextAreaElement | null>
}) {
  const borderClass = error ? 'border-red-500 ring-1 ring-red-500/40' : 'border-[var(--border)]'
  return (
    <label className="block text-sm">
      {label}
      {multiline ? (
        <textarea
          ref={inputRef as RefObject<HTMLTextAreaElement>}
          className={`mt-1 min-h-[96px] w-full rounded-lg border bg-background px-2 py-1 ${borderClass}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${label}-error` : undefined}
        />
      ) : (
        <input
          ref={inputRef as RefObject<HTMLInputElement>}
          className={`mt-1 w-full rounded-lg border bg-background px-2 py-1 ${borderClass}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${label}-error` : undefined}
        />
      )}
      {error && (
        <p id={`${label}-error`} className="mt-1 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </label>
  )
}

function ColorChip({
  color,
  active,
  locale,
  onToggle,
}: {
  color: ColorOption
  active: boolean
  locale: string
  onToggle: () => void
}) {
  const isGradient = color.hex.includes('gradient')
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`flex items-center gap-2 rounded-xl border px-2 py-2 text-left text-xs ${
        active ? 'border-violet-500 ring-2 ring-violet-500/40' : 'border-[var(--border)]'
      }`}
    >
      <span
        className="h-6 w-6 shrink-0 rounded-full border border-black/10"
        style={isGradient ? { background: color.hex } : { backgroundColor: color.hex }}
      />
      {colorLabel(color.id, locale)}
    </button>
  )
}