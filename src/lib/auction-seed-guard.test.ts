import { describe, expect, it, vi } from 'vitest'
import { assertSafeAuctionSeedDatabase } from '@/lib/auction-seed-guard'

describe('auction-seed-guard', () => {
  it('blocks production NODE_ENV', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('STAGING_AUCTION_SEED', '1')
    expect(() => assertSafeAuctionSeedDatabase()).toThrow(/production/)
    vi.unstubAllEnvs()
  })

  it('requires seed flag', () => {
    vi.stubEnv('NODE_ENV', 'test')
    vi.stubEnv('STAGING_AUCTION_SEED', '')
    vi.stubEnv('ALLOW_AUCTION_DEMO_SEED', '')
    expect(() => assertSafeAuctionSeedDatabase()).toThrow(/STAGING_AUCTION_SEED/)
    vi.unstubAllEnvs()
  })
})