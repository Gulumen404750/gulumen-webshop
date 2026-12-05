import { prisma, isDbConfigured } from '@/lib/prisma'
import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'

export async function getCachedListingVision(
  imageFingerprint: string
): Promise<ListingVisionSuggestion | null> {
  if (!isDbConfigured()) return null
  const row = await prisma.auctionListingVisionCache.findUnique({
    where: { imageFingerprint },
  })
  if (!row) return null
  return row.suggestion as ListingVisionSuggestion
}

export async function setCachedListingVision(
  imageFingerprint: string,
  suggestion: ListingVisionSuggestion,
  provider: string,
  model?: string
) {
  if (!isDbConfigured()) return
  await prisma.auctionListingVisionCache.upsert({
    where: { imageFingerprint },
    create: {
      imageFingerprint,
      suggestion: suggestion as object,
      provider,
      model: model ?? null,
    },
    update: {
      suggestion: suggestion as object,
      provider,
      model: model ?? null,
    },
  })
}