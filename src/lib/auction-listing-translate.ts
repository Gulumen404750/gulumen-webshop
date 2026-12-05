import { prisma, isDbConfigured } from '@/lib/prisma'
import { translateText, type TranslationLocale } from '@/lib/translation-provider'

const TARGET_LOCALES: TranslationLocale[] = ['hu', 'en', 'de', 'ro']

export async function getLocalizedAuctionListingFields(
  listing: { id: string; title: string; description: string },
  locale: string
): Promise<{ title: string; description: string; translated: boolean }> {
  if (!isDbConfigured()) {
    return { title: listing.title, description: listing.description, translated: false }
  }
  if (locale === 'hu') {
    return { title: listing.title, description: listing.description, translated: false }
  }
  const row = await prisma.auctionListingTranslation.findUnique({
    where: { listingId_locale: { listingId: listing.id, locale } },
  })
  if (!row) {
    return { title: listing.title, description: listing.description, translated: false }
  }
  return { title: row.title, description: row.description, translated: true }
}

/** Eredeti megőrizve; fordítások cache-elve DB-ben. */
export async function ensureAuctionListingTranslations(
  listingId: string,
  sourceLocale: TranslationLocale = 'hu'
): Promise<{ created: number; skipped: number; blocked: boolean }> {
  if (!isDbConfigured()) return { created: 0, skipped: 0, blocked: true }

  const listing = await prisma.auctionListing.findUnique({ where: { id: listingId } })
  if (!listing) return { created: 0, skipped: 0, blocked: false }

  let created = 0
  let skipped = 0
  let blocked = false

  for (const locale of TARGET_LOCALES) {
    if (locale === sourceLocale) {
      skipped += 1
      continue
    }
    const existing = await prisma.auctionListingTranslation.findUnique({
      where: { listingId_locale: { listingId, locale } },
    })
    if (existing) {
      skipped += 1
      continue
    }

    const titleResult = await translateText({
      text: listing.title,
      sourceLocale,
      targetLocale: locale,
    })
    const descResult = await translateText({
      text: listing.description,
      sourceLocale,
      targetLocale: locale,
    })

    if (!titleResult.ok || !descResult.ok) {
      if (titleResult.ok === false && titleResult.code === 'blocked') blocked = true
      skipped += 1
      continue
    }

    await prisma.auctionListingTranslation.create({
      data: {
        listingId,
        locale,
        title: titleResult.text,
        description: descResult.text,
        sourceLocale,
        provider: titleResult.provider,
      },
    })
    created += 1
  }

  return { created, skipped, blocked }
}