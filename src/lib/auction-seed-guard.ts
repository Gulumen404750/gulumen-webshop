/**
 * Megakadályozza a teszt seed éles / production adatbázison.
 * Nincs megkerülő production flag — csak explicit staging jelölés.
 */
export function assertSafeAuctionSeedDatabase(): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Auction seed tiltott NODE_ENV=production mellett.')
  }
  if (process.env.STAGING_AUCTION_SEED !== '1' && process.env.ALLOW_AUCTION_DEMO_SEED !== '1') {
    throw new Error('Állítsd be STAGING_AUCTION_SEED=1 vagy ALLOW_AUCTION_DEMO_SEED=1.')
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? process.env.BASE_URL ?? '').toLowerCase()
  if (appUrl.includes('gulumen.com') && !appUrl.includes('staging')) {
    throw new Error('Auction seed tiltott éles APP_URL mellett (gulumen.com).')
  }

  const dbUrl = (process.env.DATABASE_URL ?? '').toLowerCase()
  if (!dbUrl) return

  if (dbUrl.includes('gulumen.com')) {
    throw new Error('Auction seed tiltott éles adatbázis URL-n.')
  }

  const local = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')
  const stagingMarked = ['staging', 'stg_', '_staging', 'seed-only'].some((m) => dbUrl.includes(m))

  if (dbUrl.includes('railway.app') && !local && !stagingMarked) {
    if (process.env.STAGING_DATABASE_CONFIRM !== '1') {
      throw new Error(
        'Railway DATABASE_URL: állítsd be STAGING_DATABASE_CONFIRM=1 csak a staging Postgres service-en.'
      )
    }
  }
}