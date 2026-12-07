/**
 * Aktív aukciós hirdetések, ahol nincs megjeleníthető nyilvános eladó a kártyán.
 *
 *   npx tsx scripts/audit-auction-listing-sellers.ts
 */
import { findAuctionListingsWithUnresolvedSeller } from '@/lib/auction-catalog'

async function main() {
  const gaps = await findAuctionListingsWithUnresolvedSeller('active')
  if (gaps.length === 0) {
    console.log('OK: minden aktív hirdetéshez feloldható nyilvános eladónév.')
    return
  }
  console.log(`Figyelem: ${gaps.length} hirdetésnél hiányzik a megjeleníthető eladó:\n`)
  for (const g of gaps) {
    console.log(`  - ${g.listingId}  reason=${g.reason}  sellerProfileId=${g.sellerProfileId ?? '—'}`)
  }
  process.exitCode = 1
}

main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})