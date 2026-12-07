import { createHash } from 'crypto'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { translateText, type TranslationLocale } from '@/lib/translation-provider'
import { LOCALES, isValidLocale, type Locale } from '@/i18n/locales'

const TARGET_LOCALES: TranslationLocale[] = ['hu', 'en', 'de', 'ro']

export function auctionListingTextFingerprint(title: string, description: string): string {
  return createHash('sha256').update(`${title}\0${description}`, 'utf8').digest('hex').slice(0, 32)
}

function asTranslationLocale(locale: string): TranslationLocale | null {
  return isValidLocale(locale) ? locale : null
}

export type LocalizedAuctionListingFields = {
  title: string
  description: string
  /** Igaz, ha a látogató nyelén tárolt fordítást mutatjuk (nem az eredetit). */
  translated: boolean
  sourceLocale: TranslationLocale
}

export async function getLocalizedAuctionListingFields(
  listing: {
    id: string
    title: string
    description: string
    sourceLocale?: string | null
  },
  locale: string
): Promise<LocalizedAuctionListingFields> {
  const source =
    asTranslationLocale(listing.sourceLocale ?? '') ??
    (await loadListingSourceLocale(listing.id)) ??
    'hu'

  if (!isDbConfigured()) {
    return { title: listing.title, description: listing.description, translated: false, sourceLocale: source }
  }

  if (!isValidLocale(locale) || locale === source) {
    return { title: listing.title, description: listing.description, translated: false, sourceLocale: source }
  }

  const row = await prisma.auctionListingTranslation.findUnique({
    where: { listingId_locale: { listingId: listing.id, locale } },
  })
  if (!row?.title?.trim()) {
    return { title: listing.title, description: listing.description, translated: false, sourceLocale: source }
  }

  return {
    title: row.title,
    description: row.description,
    translated: true,
    sourceLocale: source,
  }
}

async function loadListingSourceLocale(listingId: string): Promise<TranslationLocale | null> {
  const row = await prisma.auctionListing.findUnique({
    where: { id: listingId },
    select: { sourceLocale: true },
  })
  const loc = asTranslationLocale(row?.sourceLocale ?? '')
  return loc
}

async function translateListingField(
  text: string,
  sourceLocale: TranslationLocale,
  targetLocale: TranslationLocale
) {
  return translateText({
    text,
    sourceLocale,
    targetLocale,
    context: 'auction_listing',
  })
}

/** Szinkron – újrafordítás szükséges-e a fingerprint alapján. */
async function syncTranslationStaleState(listingId: string): Promise<void> {
  const listing = await prisma.auctionListing.findUnique({
    where: { id: listingId },
    select: { title: true, description: true, translationFingerprint: true },
  })
  if (!listing) return
  const fp = auctionListingTextFingerprint(listing.title, listing.description)
  if (listing.translationFingerprint === fp) return
  await prisma.auctionListingTranslation.deleteMany({ where: { listingId } })
  await prisma.auctionListing.update({
    where: { id: listingId },
    data: { translationFingerprint: fp },
  })
}

/** Eredeti megőrizve; fordítások cache-elve DB-ben. */
export async function ensureAuctionListingTranslations(
  listingId: string
): Promise<{ created: number; skipped: number; blocked: boolean }> {
  if (!isDbConfigured()) return { created: 0, skipped: 0, blocked: true }

  await syncTranslationStaleState(listingId)

  const listing = await prisma.auctionListing.findUnique({ where: { id: listingId } })
  if (!listing) return { created: 0, skipped: 0, blocked: false }

  const sourceLocale =
    asTranslationLocale(listing.sourceLocale) ??
    (await import('@/lib/auction-listing-locale-detect')).detectAuctionListingSourceLocale(
      listing.title,
      listing.description
    )

  if (listing.sourceLocale !== sourceLocale) {
    await prisma.auctionListing.update({
      where: { id: listingId },
      data: { sourceLocale },
    })
  }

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

    const titleResult = await translateListingField(listing.title, sourceLocale, locale)
    const descResult = await translateListingField(listing.description, sourceLocale, locale)

    if (!titleResult.ok || !descResult.ok) {
      if (titleResult.ok === false && titleResult.code === 'blocked') blocked = true
      skipped += 1
      continue
    }

    await prisma.auctionListingTranslation.upsert({
      where: { listingId_locale: { listingId, locale } },
      create: {
        listingId,
        locale,
        title: titleResult.text,
        description: descResult.text,
        sourceLocale,
        provider: titleResult.provider,
      },
      update: {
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

/** Közzététel / szerkesztés után háttérben (ne blokkolja a hirdetőt). */
export function scheduleAuctionListingTranslations(listingId: string): void {
  void ensureAuctionListingTranslations(listingId).catch((err) => {
    console.error(`[auction-listing-translate] background failed for ${listingId}`, err)
  })
}

/** Szövegmódosítás után: fingerprint frissítése + új fordítások ütemezése. */
export async function onAuctionListingTextUpdated(
  listingId: string,
  title: string,
  description: string
): Promise<void> {
  if (!isDbConfigured()) return
  const fp = auctionListingTextFingerprint(title, description)
  const { detectAuctionListingSourceLocale } = await import('@/lib/auction-listing-locale-detect')
  const sourceLocale = detectAuctionListingSourceLocale(title, description)
  await prisma.auctionListing.update({
    where: { id: listingId },
    data: { translationFingerprint: fp, sourceLocale },
  })
  await prisma.auctionListingTranslation.deleteMany({ where: { listingId } })
  scheduleAuctionListingTranslations(listingId)
}

export type AuctionTranslationBackfillGap = {
  listingId: string
  title: string
  sourceLocale: string
  missingLocales: Locale[]
}

/** Aktív hirdetések, ahol hiányzik egy vagy több célnyelvi fordítás (pótlási tervhez). */
export async function listAuctionTranslationBackfillGaps(
  limit = 500
): Promise<AuctionTranslationBackfillGap[]> {
  if (!isDbConfigured()) return []
  const rows = await prisma.auctionListing.findMany({
    where: { status: 'active' },
    select: {
      id: true,
      title: true,
      sourceLocale: true,
      translations: { select: { locale: true } },
    },
    take: limit,
    orderBy: { createdAt: 'asc' },
  })
  const gaps: AuctionTranslationBackfillGap[] = []
  for (const row of rows) {
    const source = asTranslationLocale(row.sourceLocale) ?? 'hu'
    const have = new Set(row.translations.map((t) => t.locale))
    const missingLocales = LOCALES.filter((l) => l !== source && !have.has(l))
    if (missingLocales.length > 0) {
      gaps.push({
        listingId: row.id,
        title: row.title,
        sourceLocale: source,
        missingLocales,
      })
    }
  }
  return gaps
}