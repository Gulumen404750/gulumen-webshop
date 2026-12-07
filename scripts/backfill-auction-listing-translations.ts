/**
 * Aukciós fordítás pótlás / audit – alapból csak dry-run.
 *
 *   npx tsx scripts/backfill-auction-listing-translations.ts --dry-run
 *   ALLOW_AUCTION_TRANSLATION_BACKFILL=1 npx tsx scripts/backfill-auction-listing-translations.ts --limit 5
 */
import {
  ensureAuctionListingTranslations,
  listAuctionTranslationBackfillGaps,
} from '@/lib/auction-listing-translate'

async function main() {
  const args = process.argv.slice(2)
  const dryRun = !args.includes('--execute')
  const limitArg = args.find((a) => a.startsWith('--limit='))
  const limit = limitArg ? Number(limitArg.split('=')[1]) : dryRun ? 500 : 10

  const gaps = await listAuctionTranslationBackfillGaps(limit)
  if (gaps.length === 0) {
    console.log('Nincs pótlandó hirdetés a megadott limiten belül.')
    return
  }

  console.log(`${gaps.length} hirdetésnél hiányzik legalább egy fordítás:\n`)
  for (const g of gaps) {
    console.log(
      `  ${g.listingId}  „${g.title.slice(0, 40)}”  forrás=${g.sourceLocale}  hiány: ${g.missingLocales.join(', ')}`
    )
  }

  if (dryRun) {
    console.log('\nDry-run – nincs API hívás. Futtatás: ALLOW_AUCTION_TRANSLATION_BACKFILL=1 ... --execute --limit=N')
    return
  }

  if (process.env.ALLOW_AUCTION_TRANSLATION_BACKFILL !== '1') {
    console.error(
      '\nTömeges fordítás blokkolva. Állítsd be: ALLOW_AUCTION_TRANSLATION_BACKFILL=1 (lásd docs/AUCTION_LISTING_TRANSLATION_BACKFILL.md)'
    )
    process.exitCode = 1
    return
  }

  console.log(`\nPótlás indul (max ${gaps.length} hirdetés)…`)
  for (const g of gaps) {
    const result = await ensureAuctionListingTranslations(g.listingId)
    console.log(`  ${g.listingId}: created=${result.created} skipped=${result.skipped} blocked=${result.blocked}`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})