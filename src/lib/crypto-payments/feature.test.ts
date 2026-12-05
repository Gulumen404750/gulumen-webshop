import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  canCreateLiveCryptoPayment,
  canShowCryptoCheckoutUi,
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
})