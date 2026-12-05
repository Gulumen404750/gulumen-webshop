import { describe, expect, it, afterEach } from 'vitest'
import {
  isAuctionPublicBetaEnabled,
  isAuctionBetaMode,
  isRealAuctionPaymentAllowed,
  isAuctionSimulatedPaymentAllowed,
} from '@/lib/auction-beta'

describe('auction-beta', () => {
  const env = process.env

  afterEach(() => {
    process.env = { ...env }
  })

  it('public beta enables beta mode and blocks live payments', () => {
    process.env = { ...env, AUCTION_PUBLIC_BETA: 'true' }
    expect(isAuctionPublicBetaEnabled()).toBe(true)
    expect(isAuctionBetaMode()).toBe(true)
    expect(isRealAuctionPaymentAllowed()).toBe(false)
    expect(isAuctionSimulatedPaymentAllowed()).toBe(true)
  })

  it('without beta, simulated payments off by default', () => {
    process.env = { ...env }
    delete process.env.AUCTION_PUBLIC_BETA
    delete process.env.AUCTION_BETA_MODE
    delete process.env.AUCTION_SIMULATED_PAYMENTS
    expect(isAuctionBetaMode()).toBe(false)
    expect(isAuctionSimulatedPaymentAllowed()).toBe(false)
  })
})