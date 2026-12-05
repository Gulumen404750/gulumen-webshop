import { prisma, isDbConfigured } from '@/lib/prisma'
import { getLocalizedAuctionListingFields } from '@/lib/auction-listing-translate'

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
  endsAt: string
  bidCount: number
  listingKind: string
  sellerName: string
  sellerRatingAvg: number | null
  category: string | null
}

type ListingRow = {
  id: string
  sellerProfileId: string
  title: string
  description: string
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
  category: string | null
  seller: { displayName: string }
  _count: { bids: number }
}

async function sellerRatingAvg(sellerProfileId: string): Promise<number | null> {
  const agg = await prisma.sellerRating.aggregate({
    where: { sellerProfileId },
    _avg: { stars: true },
  })
  return agg._avg.stars
}

async function mapRow(row: ListingRow, locale?: string): Promise<AuctionListingCardData> {
  const avg = await sellerRatingAvg(row.sellerProfileId)
  const localized = await getLocalizedAuctionListingFields(row, locale ?? 'hu')
  return {
    id: row.id,
    title: localized.title,
    coverImage: row.coverImage,
    images: row.images ?? [],
    brand: row.brand,
    size: row.size,
    conditionLabel: row.conditionLabel,
    startPriceHuf: row.startPriceHuf,
    currentPriceHuf: row.currentPriceHuf,
    bidIncrementHuf: row.bidIncrementHuf,
    buyNowPriceHuf: row.buyNowPriceHuf,
    endsAt: row.endsAt.toISOString(),
    bidCount: row._count.bids,
    listingKind: row.listingKind,
    category: row.category,
    sellerName: row.seller.displayName,
    sellerRatingAvg: avg,
  }
}

const listingInclude = {
  seller: { select: { displayName: true } },
  _count: { select: { bids: true } },
} as const

export async function fetchAuctionListingCards(params: {
  status?: string
  listingKind?: string
  orderBy?: 'endsAt' | 'createdAt' | 'bids'
  limit?: number
  endingWithinHours?: number
  locale?: string
}): Promise<AuctionListingCardData[]> {
  if (!isDbConfigured()) return []
  const limit = Math.min(params.limit ?? 12, 48)
  const where: Record<string, unknown> = { status: params.status ?? 'active' }
  if (params.listingKind) where.listingKind = params.listingKind
  if (params.endingWithinHours) {
    const before = new Date(Date.now() + params.endingWithinHours * 3600 * 1000)
    where.endsAt = { lte: before }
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
  for (const row of rows) {
    cards.push(await mapRow(row as ListingRow, params.locale))
  }
  return cards
}

export async function searchAuctionListingCards(
  q: string,
  limit = 24,
  locale?: string
): Promise<AuctionListingCardData[]> {
  if (!isDbConfigured() || !q.trim()) return []
  const rows = await prisma.auctionListing.findMany({
    where: {
      status: 'active',
      OR: [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { brand: { contains: q, mode: 'insensitive' } },
      ],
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