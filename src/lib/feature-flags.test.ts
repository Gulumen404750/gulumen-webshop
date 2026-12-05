import { describe, expect, it, afterEach } from 'vitest'
import { isAuctionPublicEnabled, isShopChannelSwitcherEnabled } from '@/lib/feature-flags'

describe('feature-flags', () => {
  const env = process.env

  afterEach(() => {
    process.env = { ...env }
  })

  it('auction defaults off in production without env', () => {
    process.env = { ...env, NODE_ENV: 'production' }
    delete process.env.AUCTION_PUBLIC_ENABLED
    expect(isAuctionPublicEnabled()).toBe(false)
  })

  it('auction can be enabled in production via env', () => {
    process.env = { ...env, NODE_ENV: 'production', AUCTION_PUBLIC_ENABLED: 'true' }
    expect(isAuctionPublicEnabled()).toBe(true)
  })

  it('public beta enables auction in production', () => {
    process.env = { ...env, NODE_ENV: 'production', AUCTION_PUBLIC_BETA: 'true' }
    delete process.env.AUCTION_PUBLIC_ENABLED
    expect(isAuctionPublicEnabled()).toBe(true)
  })

  it('channel switcher defaults on', () => {
    delete process.env.SHOP_CHANNEL_SWITCHER_ENABLED
    expect(isShopChannelSwitcherEnabled()).toBe(true)
  })
})