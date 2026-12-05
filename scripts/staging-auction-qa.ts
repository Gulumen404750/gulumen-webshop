/**
 * Staging QA – migráció + seed guard + cron szimuláció (DB szükséges).
 * INTEGRATION_AUCTION_TEST=1 STAGING_AUCTION_SEED=1 STAGING_DATABASE_CONFIRM=1 npx tsx scripts/staging-auction-qa.ts
 */
import { assertSafeAuctionSeedDatabase } from '../src/lib/auction-seed-guard'
import { closeExpiredAuctions } from '../src/lib/auction-service'
import { processEndingSoonAuctionNotifications } from '../src/lib/auction-notification-jobs'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('[qa] seed guard...')
  try {
    assertSafeAuctionSeedDatabase()
  } catch (e) {
    console.error('[qa] seed guard FAIL (szándékos éles védelem):', e)
    process.exit(1)
  }

  const count = await prisma.auctionListing.count()
  console.log('[qa] active listings in DB:', count)

  const closed = await closeExpiredAuctions()
  console.log('[qa] closeExpiredAuctions:', closed)

  const ending = await processEndingSoonAuctionNotifications()
  console.log('[qa] ending_soon notifications:', ending)

  console.log('[qa] done — futtasd npm run seed:auction-staging előtte staging DB-n')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())