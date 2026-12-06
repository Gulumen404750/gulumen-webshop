import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  canCreateLiveCryptoPayment,
  canShowCryptoCheckoutUi,
  getCryptoPaymentsPublicSnapshot,
  isCryptoDemoModeEnabled,
  isCryptoCheckoutPreviewEnabled,
} from '@/lib/crypto-payments/feature'

describe('crypto payment feature flags', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('preview alapból nem éles környezetben', () => {
    vi.stubEnv('NODE_ENV', 'test')
    expect(isCryptoCheckoutPreviewEnabled()).toBe(true)
  })

  it('live csak token + flag mellett', () => {
    vi.stubEnv('CRYPTO_PAYMENTS_LIVE', 'true')
    expect(canCreateLiveCryptoPayment()).toBe(false)
    vi.stubEnv('COINGATE_API_TOKEN', 't')
    expect(canCreateLiveCryptoPayment()).toBe(true)
  })

  it('demo mód live nélkül', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('CRYPTO_PAYMENTS_LIVE', 'false')
    expect(isCryptoDemoModeEnabled()).toBe(true)
    expect(canShowCryptoCheckoutUi()).toBe(true)
  })

  it('élesben tulajdonosi session preview globális preview nélkül', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('CRYPTO_CHECKOUT_PREVIEW', 'false')
    expect(canShowCryptoCheckoutUi()).toBe(false)
    expect(canShowCryptoCheckoutUi({ ownerPreviewSession: true })).toBe(true)
    const snap = getCryptoPaymentsPublicSnapshot({ ownerPreviewSession: true })
    expect(snap.visible).toBe(true)
    expect(snap.previewScope).toBe('owner_preview')
    expect(snap.live).toBe(false)
  })

  it('élesben nyilvános preview scope', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('CRYPTO_CHECKOUT_PREVIEW', 'true')
    const snap = getCryptoPaymentsPublicSnapshot()
    expect(snap.previewScope).toBe('public_preview')
  })
})