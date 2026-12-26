import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  DummyProvider,
  getPaymentProvider,
  isDummyPaymentFallbackAllowed,
  PaymentProviderUnavailableError,
  resetPaymentProviderForTests,
  setDefaultPaymentProvider,
} from './payment-provider'

const ORIGINAL = {
  NODE_ENV: process.env.NODE_ENV,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  RAILWAY_ENVIRONMENT: process.env.RAILWAY_ENVIRONMENT,
  RAILWAY_PROJECT_ID: process.env.RAILWAY_PROJECT_ID,
}

function setEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name]
  else process.env[name] = value
}

describe('getPaymentProvider production fallback', () => {
  beforeEach(() => {
    resetPaymentProviderForTests()
    setEnv('STRIPE_SECRET_KEY', undefined)
    setEnv('RAILWAY_ENVIRONMENT', undefined)
    setEnv('RAILWAY_PROJECT_ID', undefined)
  })

  afterEach(() => {
    resetPaymentProviderForTests()
    setEnv('NODE_ENV', ORIGINAL.NODE_ENV)
    setEnv('STRIPE_SECRET_KEY', ORIGINAL.STRIPE_SECRET_KEY)
    setEnv('RAILWAY_ENVIRONMENT', ORIGINAL.RAILWAY_ENVIRONMENT)
    setEnv('RAILWAY_PROJECT_ID', ORIGINAL.RAILWAY_PROJECT_ID)
  })

  it('uses DummyProvider in non-production when Stripe is unset', () => {
    setEnv('NODE_ENV', 'test')
    expect(isDummyPaymentFallbackAllowed()).toBe(true)
    expect(getPaymentProvider()).toBeInstanceOf(DummyProvider)
  })

  it('refuses DummyProvider in production when Stripe is unset', () => {
    setEnv('NODE_ENV', 'production')
    expect(isDummyPaymentFallbackAllowed()).toBe(false)
    expect(() => getPaymentProvider()).toThrow(PaymentProviderUnavailableError)
  })

  it('refuses an injected DummyProvider in production', () => {
    setEnv('NODE_ENV', 'production')
    setDefaultPaymentProvider(new DummyProvider())
    expect(() => getPaymentProvider()).toThrow(PaymentProviderUnavailableError)
  })
})
