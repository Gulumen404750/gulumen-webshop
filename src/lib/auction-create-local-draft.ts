export const AUCTION_CREATE_DRAFT_KEY = 'gulumen-auction-listing-draft'

/** Egy közzétételi folyamat – dupla kattintás / újrapróbálás ugyanazt a hirdetést adja vissza. */
export const AUCTION_CREATE_PUBLISH_IDEM_KEY = 'gulumen-auction-listing-publish-idem'

export function readOrCreateAuctionPublishIdempotencyKey(): string {
  if (typeof window === 'undefined') return ''
  try {
    const existing = sessionStorage.getItem(AUCTION_CREATE_PUBLISH_IDEM_KEY)?.trim()
    if (existing) return existing
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `idem-${Date.now()}`
    sessionStorage.setItem(AUCTION_CREATE_PUBLISH_IDEM_KEY, created)
    return created
  } catch {
    return `idem-${Date.now()}`
  }
}

export function clearAuctionPublishIdempotencyKey(): void {
  if (typeof window === 'undefined') return
  try {
    sessionStorage.removeItem(AUCTION_CREATE_PUBLISH_IDEM_KEY)
  } catch {
    // ignore
  }
}

/** Új hirdetés: üres piszkozat (nem folytatja a régit). */
export const AUCTION_CREATE_NEW_HREF = '/auction/create?new=1'

export type AuctionCreateLocalDraftMeta = {
  wizardStep?: number
}

export type StoredAuctionImageSlot = {
  id: string
  localPreview: string
  url: string
  status: 'done'
  progress: 100
}

/** Piszkozat mentéshez – csak kész URL, sorrend megmarad (borítókép = első). */
export function serializeAuctionImagesForLocalDraft(
  slots: { id: string; url?: string }[]
): StoredAuctionImageSlot[] {
  return slots
    .filter((s) => s.url)
    .map((s) => ({
      id: s.id,
      localPreview: s.url!,
      url: s.url!,
      status: 'done' as const,
      progress: 100,
    }))
}

function hydrateImageSlot(item: Record<string, unknown>): StoredAuctionImageSlot | null {
  const url = typeof item.url === 'string' ? item.url : undefined
  const id = typeof item.id === 'string' ? item.id : url ? `legacy-${url}` : `legacy-${Math.random()}`
  if (!url) return null
  return {
    id,
    url,
    localPreview: url,
    status: 'done',
    progress: 100,
  }
}

/** localStorage-ből: betölthető URL-ek, borítókép = első elem. */
export function hydrateAuctionImageSlots(raw: unknown): StoredAuctionImageSlot[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => hydrateImageSlot(item as Record<string, unknown>))
    .filter(Boolean) as StoredAuctionImageSlot[]
}

export function readAuctionCreateWizardStep(raw: Record<string, unknown>): number {
  const step = raw.wizardStep
  if (typeof step !== 'number' || !Number.isFinite(step)) return 0
  return Math.min(4, Math.max(0, Math.floor(step)))
}

function saleModePricingSnapshot(draft: Record<string, unknown>): Record<string, unknown> {
  const saleMode = draft.saleMode === 'fixed_price' ? 'fixed_price' : 'auction'
  if (saleMode === 'fixed_price') {
    return {
      saleMode,
      fixedPriceHuf: typeof draft.fixedPriceHuf === 'number' ? draft.fixedPriceHuf : 1000,
      startPriceHuf: 1000,
      bidIncrementHuf: '',
      durationDays: 7,
    }
  }
  return {
    saleMode: 'auction',
    startPriceHuf: typeof draft.startPriceHuf === 'number' ? draft.startPriceHuf : 1000,
    bidIncrementHuf: typeof draft.bidIncrementHuf === 'string' ? draft.bidIncrementHuf : '',
    durationDays: typeof draft.durationDays === 'number' ? draft.durationDays : 7,
    fixedPriceHuf: 0,
  }
}

export function buildAuctionCreateDraftSnapshot<T extends Record<string, unknown>>(
  draft: T,
  wizardStep: number
): Record<string, unknown> {
  const images = Array.isArray(draft.images)
    ? serializeAuctionImagesForLocalDraft(draft.images as { id: string; url?: string }[])
    : []
  const { reservePriceHuf: _r, buyNowPriceHuf: _b, ...rest } = draft as T & {
    reservePriceHuf?: unknown
    buyNowPriceHuf?: unknown
  }
  return {
    ...rest,
    ...saleModePricingSnapshot(draft),
    images,
    wizardStep: Math.min(4, Math.max(0, wizardStep)),
  }
}