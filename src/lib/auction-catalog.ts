import { prisma, isDbConfigured } from '@/lib/prisma'
import { getLocalizedAuctionListingFields } from '@/lib/auction-listing-translate'
import { buildAuctionListingGallery } from '@/lib/auction-listing-images'
import {
  classifyListingSellerGap,
  resolveAuctionCardSeller,
  type AuctionListingSellerGap,
} from '@/lib/auction-card-seller'

export type AuctionListingCardData = {
  id: string
  title: string
  coverImage: string | null
  images: string[]
  brand: string | null
  size: string | null
  conditionLabel: string | null
  startPriceHuf: number
  currentPriceHuf: number
  bidIncrementHuf: number | null
  buyNowPriceHuf: number | null
  saleMode: 'auction' | 'fixed_price'
  endsAt: string
  bidCount: number
  listingKind: string
  sellerProfileId: string | null
  sellerName: string | null
  sellerRatingAvg: number | null
  category: string | null
  currency?: string | null
}

type ListingRow = {
  id: string
  sellerProfileId: string
  title: string
  description: string
  sourceLocale?: string | null
  coverImage: string | null
  images: string[]
  brand: string | null
  size: string | null
  conditionLabel: string | null
  startPriceHuf: number
  currentPriceHuf: number
  bidIncrementHuf: number | null
  buyNowPriceHuf: number | null
  endsAt: Date
  listingKind: string
  saleMode: string
  category: string | null
  currency?: string | null
  seller: { displayName: string; user: { name: string | null } }
  _count: { bids: number }
}

async function sellerRatingAvg(sellerProfileId: string): Promise<number | null> {
  const agg = await prisma.sellerRating.aggregate({
    where: { sellerProfileId },
    _avg: { stars: true },
  })
  return agg._avg.stars
}

const loggedSellerGaps = new Set<string>()

function noteSellerGap(gap: AuctionListingSellerGap) {
  const key = `${gap.listingId}:${gap.reason}`
  if (loggedSellerGaps.has(key)) return
  loggedSellerGaps.add(key)
  console.warn(
    `[auction-catalog] listing ${gap.listingId}: unresolved public seller (${gap.reason}, sellerProfileId=${gap.sellerProfileId ?? '—'})`
  )
}

async function mapRow(row: ListingRow, locale?: string): Promise<AuctionListingCardData> {
  const gap = classifyListingSellerGap({
    listingId: row.id,
    sellerProfileId: row.sellerProfileId,
    sellerDisplayName: row.seller.displayName,
    greetingName: row.seller.user?.name,
  })
  if (gap) noteSellerGap(gap)
  const seller = resolveAuctionCardSeller({
    listingId: row.id,
    sellerProfileId: row.sellerProfileId,
    sellerDisplayName: row.seller.displayName,
    greetingName: row.seller.user?.name,
  })
  const avg = seller ? await sellerRatingAvg(seller.sellerProfileId) : null
  const localized = await getLocalizedAuctionListingFields(row, locale ?? 'hu')
  const gallery = buildAuctionListingGallery(row.coverImage, row.images ?? [])
  return {
    id: row.id,
    title: localized.title,
    coverImage: gallery[0] ?? null,
    images: gallery,
    brand: row.brand,
    size: row.size,
    conditionLabel: row.conditionLabel,
    startPriceHuf: row.startPriceHuf,
    currentPriceHuf: row.currentPriceHuf,
    bidIncrementHuf: row.bidIncrementHuf,
    buyNowPriceHuf: row.buyNowPriceHuf,
    saleMode: row.saleMode === 'fixed_price' ? 'fixed_price' : 'auction',
    endsAt: row.endsAt.toISOString(),
    bidCount: row._count.bids,
    listingKind: row.listingKind,
    category: row.category,
    sellerProfileId: seller?.sellerProfileId ?? null,
    sellerName: seller?.sellerName ?? null,
    sellerRatingAvg: avg,
    currency: row.currency ?? 'HUF',
  }
}

/** Aktív hirdetések, ahol nincs megjeleníthető nyilvános eladó (audit / üzemeltetés). */
export async function findAuctionListingsWithUnresolvedSeller(
  status = 'active'
): Promise<AuctionListingSellerGap[]> {
  if (!isDbConfigured()) return []
  const rows = await prisma.auctionListing.findMany({
    where: { status },
    select: {
      id: true,
      sellerProfileId: true,
      seller: { select: { displayName: true, user: { select: { name: true } } } },
    },
  })
  const gaps: AuctionListingSellerGap[] = []
  for (const row of rows) {
    const gap = classifyListingSellerGap({
      listingId: row.id,
      sellerProfileId: row.sellerProfileId,
      sellerDisplayName: row.seller.displayName,
      greetingName: row.seller.user?.name,
    })
    if (gap) gaps.push(gap)
  }
  return gaps
}

const listingInclude = {
  seller: { select: { displayName: true, user: { select: { name: true } } } },
  _count: { select: { bids: true } },
} as const

export async function fetchAuctionListingCards(params: {
  status?: string
  listingKind?: string
  orderBy?: 'endsAt' | 'createdAt' | 'bids'
  /** Legalább ennyi licit (pl. „Legtöbb licit” blokk). */
  minBidCount?: number
  limit?: number
  endingWithinHours?: number
  locale?: string
  brand?: string
  size?: string
  color?: string
  material?: string
  conditionLabel?: string
  category?: string
  categoryNodeId?: string
  minPriceHuf?: number
  maxPriceHuf?: number
}): Promise<AuctionListingCardData[]> {
  if (!isDbConfigured()) return []
  const limit = Math.min(params.limit ?? 12, 48)
  const where: Record<string, unknown> = { status: params.status ?? 'active' }
  if (params.listingKind) where.listingKind = params.listingKind
  if (params.brand?.trim()) where.brand = { equals: params.brand.trim(), mode: 'insensitive' }
  if (params.size?.trim()) where.size = { equals: params.size.trim(), mode: 'insensitive' }
  if (params.color?.trim()) where.color = { contains: params.color.trim(), mode: 'insensitive' }
  if (params.material?.trim()) where.material = { contains: params.material.trim(), mode: 'insensitive' }
  if (params.conditionLabel?.trim()) where.conditionLabel = { equals: params.conditionLabel.trim(), mode: 'insensitive' }
  if (params.category?.trim()) where.category = { contains: params.category.trim(), mode: 'insensitive' }
  if (params.categoryNodeId?.trim()) where.categoryNodeId = params.categoryNodeId.trim()
  if (params.minPriceHuf != null && Number.isFinite(params.minPriceHuf)) {
    where.currentPriceHuf = { ...(where.currentPriceHuf as object), gte: params.minPriceHuf }
  }
  if (params.maxPriceHuf != null && Number.isFinite(params.maxPriceHuf)) {
    where.currentPriceHuf = { ...(where.currentPriceHuf as object), lte: params.maxPriceHuf }
  }
  if (params.endingWithinHours) {
    const before = new Date(Date.now() + params.endingWithinHours * 3600 * 1000)
    where.endsAt = { lte: before }
  }
  if (params.minBidCount != null && params.minBidCount > 0) {
    where.bids = { some: {} }
  }

  const orderBy =
    params.orderBy === 'createdAt'
      ? { createdAt: 'desc' as const }
      : params.orderBy === 'bids'
        ? { bids: { _count: 'desc' as const } }
        : { endsAt: 'asc' as const }

  const rows = await prisma.auctionListing.findMany({
    where,
    orderBy,
    take: limit,
    include: listingInclude,
  })

  const cards: AuctionListingCardData[] = []
  const seenIds = new Set<string>()
  for (const row of rows) {
    if (seenIds.has(row.id)) continue
    seenIds.add(row.id)
    cards.push(await mapRow(row as ListingRow, params.locale))
  }
  return cards
}

export async function searchAuctionListingCards(
  q: string,
  limit = 24,
  locale?: string,
  filters?: {
    brand?: string
    size?: string
    color?: string
    material?: string
    conditionLabel?: string
    category?: string
    categoryNodeId?: string
    minPriceHuf?: number
    maxPriceHuf?: number
  }
): Promise<AuctionListingCardData[]> {
  if (!isDbConfigured() || !q.trim()) return []
  const and: Record<string, unknown>[] = [
    {
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { brand: { contains: q, mode: 'insensitive' } },
      ],
    },
  ]
  if (filters?.brand?.trim()) and.push({ brand: { equals: filters.brand.trim(), mode: 'insensitive' } })
  if (filters?.size?.trim()) and.push({ size: { equals: filters.size.trim(), mode: 'insensitive' } })
  if (filters?.color?.trim()) and.push({ color: { contains: filters.color.trim(), mode: 'insensitive' } })
  if (filters?.material?.trim()) and.push({ material: { contains: filters.material.trim(), mode: 'insensitive' } })
  if (filters?.conditionLabel?.trim())
    and.push({ conditionLabel: { equals: filters.conditionLabel.trim(), mode: 'insensitive' } })
  if (filters?.category?.trim()) and.push({ category: { contains: filters.category.trim(), mode: 'insensitive' } })
  if (filters?.categoryNodeId?.trim()) and.push({ categoryNodeId: filters.categoryNodeId.trim() })
  if (filters?.minPriceHuf != null && Number.isFinite(filters.minPriceHuf))
    and.push({ currentPriceHuf: { gte: filters.minPriceHuf } })
  if (filters?.maxPriceHuf != null && Number.isFinite(filters.maxPriceHuf))
    and.push({ currentPriceHuf: { lte: filters.maxPriceHuf } })

  const rows = await prisma.auctionListing.findMany({
    where: {
      status: 'active',
      AND: and,
    },
    take: limit,
    include: listingInclude,
    orderBy: { endsAt: 'asc' },
  })
  const cards: AuctionListingCardData[] = []
  for (const row of rows) {
    cards.push(await mapRow(row as ListingRow, locale))
  }
  return cards
}