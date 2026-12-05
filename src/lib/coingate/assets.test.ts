import { afterEach, describe, expect, it } from 'vitest'
import { listAllowedPayCurrencies, normalizePayCurrency } from '@/lib/coingate/assets'

describe('listAllowedPayCurrencies', () => {
  afterEach(() => {
    delete process.env.COINGATE_ENABLE_BTC
    delete process.env.COINGATE_ENABLE_USDT
  })

  it('alapból SOL, ETH, USDC', () => {
    delete process.env.COINGATE_ENABLE_BTC
    expect(listAllowedPayCurrencies()).toEqual(['SOL', 'ETH', 'USDC'])
  })

  it('BTC csak COINGATE_ENABLE_BTC=true esetén', () => {
    process.env.COINGATE_ENABLE_BTC = 'true'
    expect(listAllowedPayCurrencies()).toEqual(['SOL', 'ETH', 'USDC', 'BTC'])
    expect(normalizePayCurrency('btc')).toBe('BTC')
  })

  it('BTC nélkül normalizePayCurrency null', () => {
    delete process.env.COINGATE_ENABLE_BTC
    expect(normalizePayCurrency('BTC')).toBeNull()
    expect(normalizePayCurrency('eth')).toBe('ETH')
  })

  it('USDT csak COINGATE_ENABLE_USDT=true esetén', () => {
    process.env.COINGATE_ENABLE_USDT = 'true'
    expect(listAllowedPayCurrencies()).toContain('USDT')
    expect(normalizePayCurrency('usdt')).toBe('USDT')
  })
})