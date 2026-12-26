import { z } from 'zod'
import { createAuctionListing } from '@/lib/auction-service'
import { scheduleAuctionListingTranslations } from '@/lib/auction-listing-translate'
import { splitCsvLine } from '@/lib/csv-parse'

const rowSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(8000),
  startPriceHuf: z.number().int().min(100),
  durationDays: z.number().int().min(1).max(30).default(7),
  category: z.string().max(80).optional(),
  subcategory: z.string().max(80).optional(),
  coverImage: z.string().min(1).max(2048).optional(),
  images: z.array(z.string()).max(12).optional(),
})

const bulkSchema = z.object({
  listings: z.array(rowSchema).min(1).max(50),
})

export type BulkImportResult = {
  created: string[]
  errors: { index: number; message: string }[]
  translationBlocked: boolean
}

export async function importAuctionListingsBulk(input: {
  userId: string
  displayName: string
  listings: unknown[]
}): Promise<BulkImportResult> {
  const parsed = bulkSchema.safeParse({ listings: input.listings })
  if (!parsed.success) {
    return {
      created: [],
      errors: [{ index: -1, message: parsed.error.message }],
      translationBlocked: false,
    }
  }

  const created: string[] = []
  const errors: { index: number; message: string }[] = []

  for (let i = 0; i < parsed.data.listings.length; i++) {
    const row = parsed.data.listings[i]!
    try {
      const listing = await createAuctionListing({
        userId: input.userId,
        displayName: input.displayName,
        title: row.title,
        description: row.description,
        startPriceHuf: row.startPriceHuf,
        durationDays: row.durationDays,
        category: row.category,
        subcategory: row.subcategory,
        coverImage: row.coverImage,
        images: row.images ?? (row.coverImage ? [row.coverImage] : []),
      })
      created.push(listing.id)
      scheduleAuctionListingTranslations(listing.id)
    } catch (e) {
      errors.push({ index: i, message: e instanceof Error ? e.message : 'create_failed' })
    }
  }

  return { created, errors, translationBlocked: false }
}

/** Egyszerű CSV: title,description,startPriceHuf,durationDays,category */
export function parseAuctionBulkCsv(text: string): z.infer<typeof rowSchema>[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2) return []
  const rows: z.infer<typeof rowSchema>[] = []
  for (let i = 1; i < lines.length; i++) {
    const parts = splitCsvLine(lines[i]!, ',').map((p) => p.trim())
    if (parts.length < 3) continue
    rows.push({
      title: parts[0] ?? '',
      description: parts[1] ?? '',
      startPriceHuf: Number(parts[2]) || 1000,
      durationDays: Number(parts[3]) || 7,
      category: parts[4] || undefined,
    })
  }
  return rows
}