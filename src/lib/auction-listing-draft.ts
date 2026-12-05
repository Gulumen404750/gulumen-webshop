import { prisma, isDbConfigured } from '@/lib/prisma'
import { fingerprintAuctionImageSlots } from '@/lib/auction-vision-fingerprint'
import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'

export type AuctionDraftImageSlot = {
  id: string
  localPreview: string
  url?: string
  status: 'compressing' | 'uploading' | 'done' | 'error'
  progress: number
  errorCode?: string
  contentRevision?: number
}

export type AuctionListingDraftPayload = {
  images: AuctionDraftImageSlot[]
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
  startPriceHuf: number
  reservePriceHuf: string
  bidIncrementHuf: string
  buyNowPriceHuf: string
  durationDays: number
  shippingNote: string
  sellerOffersFreeShipping: boolean
}

export function emptyAuctionListingDraftPayload(): AuctionListingDraftPayload {
  return {
    images: [],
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
    startPriceHuf: 1000,
    reservePriceHuf: '',
    bidIncrementHuf: '',
    buyNowPriceHuf: '',
    durationDays: 7,
    shippingNote: '',
    sellerOffersFreeShipping: false,
  }
}

export function computeDraftCompletionPercent(payload: AuctionListingDraftPayload): number {
  let score = 0
  const readyImages = payload.images.filter((i) => i.url && i.status === 'done').length
  if (readyImages >= 1) score += 20
  if (readyImages >= 3) score += 10
  if (payload.title.trim()) score += 15
  if (payload.description.trim()) score += 10
  if (payload.categoryNodeId) score += 15
  if (payload.brand) score += 8
  if (payload.conditionId) score += 7
  if (payload.startPriceHuf > 0) score += 10
  if (payload.shippingNote.trim() || payload.sellerOffersFreeShipping) score += 5
  return Math.min(100, score)
}

export function summarizeDraftPayload(payload: AuctionListingDraftPayload) {
  const imageCount = payload.images.filter((i) => i.url && i.status === 'done').length
  const cover = payload.images.find((i) => i.url)?.url ?? null
  return {
    title: payload.title.trim(),
    coverImageUrl: cover,
    imageCount,
    imageFingerprint: fingerprintAuctionImageSlots(payload.images),
    completionPercent: computeDraftCompletionPercent(payload),
  }
}

export async function createAuctionListingDraft(userId: string) {
  if (!isDbConfigured()) throw new Error('db_not_configured')
  const payload = emptyAuctionListingDraftPayload()
  return prisma.auctionListingDraft.create({
    data: {
      userId,
      payload: payload as object,
      title: '',
      imageCount: 0,
      completionPercent: 0,
    },
  })
}

export async function listAuctionListingDrafts(userId: string) {
  if (!isDbConfigured()) return []
  return prisma.auctionListingDraft.findMany({
    where: { userId, publishedListingId: null },
    orderBy: { updatedAt: 'desc' },
    take: 50,
    select: {
      id: true,
      title: true,
      coverImageUrl: true,
      lastStep: true,
      completionPercent: true,
      imageCount: true,
      updatedAt: true,
    },
  })
}

export async function getAuctionListingDraftForUser(userId: string, id: string) {
  if (!isDbConfigured()) return null
  return prisma.auctionListingDraft.findFirst({
    where: { id, userId, publishedListingId: null },
  })
}

export async function updateAuctionListingDraft(
  userId: string,
  id: string,
  input: { payload?: AuctionListingDraftPayload; lastStep?: number }
) {
  if (!isDbConfigured()) throw new Error('db_not_configured')
  const existing = await getAuctionListingDraftForUser(userId, id)
  if (!existing) return null
  const payload = (input.payload ?? existing.payload) as AuctionListingDraftPayload
  const summary = summarizeDraftPayload(payload)
  return prisma.auctionListingDraft.update({
    where: { id },
    data: {
      payload: payload as object,
      lastStep: input.lastStep ?? existing.lastStep,
      title: summary.title,
      coverImageUrl: summary.coverImageUrl,
      imageCount: summary.imageCount,
      imageFingerprint: summary.imageFingerprint,
      completionPercent: summary.completionPercent,
    },
  })
}

export async function deleteAuctionListingDraft(userId: string, id: string) {
  if (!isDbConfigured()) return false
  const row = await prisma.auctionListingDraft.findFirst({ where: { id, userId } })
  if (!row) return false
  await prisma.auctionListingDraft.delete({ where: { id } })
  return true
}

export async function duplicateAuctionListingDraft(userId: string, id: string) {
  const row = await getAuctionListingDraftForUser(userId, id)
  if (!row) return null
  const payload = row.payload as AuctionListingDraftPayload
  const copy: AuctionListingDraftPayload = {
    ...payload,
    touched: { ...payload.touched },
    aiVisionCache: payload.aiVisionCache ? { ...payload.aiVisionCache } : undefined,
    images: payload.images.map((i) => ({ ...i })),
  }
  return createAuctionListingDraft(userId).then((created) =>
    updateAuctionListingDraft(userId, created.id, { payload: copy, lastStep: row.lastStep })
  )
}

export async function markDraftPublished(userId: string, draftId: string, listingId: string) {
  if (!isDbConfigured()) return
  await prisma.auctionListingDraft.updateMany({
    where: { id: draftId, userId },
    data: { publishedListingId: listingId },
  })
}

/** Képcsere után AI által kitöltött, nem kézzel szerkesztett mezők törlése. */
export function clearAiFilledFieldsOnImageChange(
  payload: AuctionListingDraftPayload,
  prevFingerprint: string | null,
  nextFingerprint: string
): AuctionListingDraftPayload {
  if (prevFingerprint === nextFingerprint) return payload
  const touched = payload.touched ?? {}
  const next = { ...payload, aiVisionCache: undefined }
  const clearIfNotTouched = (key: keyof AuctionListingDraftPayload, empty: string | string[]) => {
    if (touched[key as string]) return
    if (Array.isArray(empty)) (next as Record<string, unknown>)[key as string] = empty
    else (next as Record<string, unknown>)[key as string] = empty
  }
  clearIfNotTouched('title', '')
  clearIfNotTouched('description', '')
  clearIfNotTouched('brand', '')
  clearIfNotTouched('productModel', '')
  clearIfNotTouched('size', '')
  clearIfNotTouched('customSize', '')
  clearIfNotTouched('categoryNodeId', '')
  clearIfNotTouched('category', '')
  clearIfNotTouched('subcategory', '')
  clearIfNotTouched('conditionId', '')
  clearIfNotTouched('defects', '')
  if (!touched.colorIds) next.colorIds = []
  if (!touched.materials) next.materials = []
  return next
}