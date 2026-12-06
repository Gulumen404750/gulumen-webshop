import { describe, expect, it } from 'vitest'
import {
  auctionDisplayCurrencyForLocale,
  convertListingAmountToDisplayMajor,
  defaultAuctionDisplayCurrency,
  formatAuctionDualMoney,
  joinDualMoney,
} from '@/lib/auction-display-currency'

const fxApi = { hufPerEur: 400, ronPerEur: 5, source: 'api' as const, date: '2026-01-01' }
const fxFallback = { hufPerEur: 395, ronPerEur: 4.97, source: 'fallback' as const, date: '' }

describe('defaultAuctionDisplayCurrency', () => {
  it('maps HU, RO, DE', () => {
    expect(defaultAuctionDisplayCurrency('HU')).toBe('HUF')
    expect(defaultAuctionDisplayCurrency('RO')).toBe('RON')
    expect(defaultAuctionDisplayCurrency('DE')).toBe('EUR')
  })
})

describe('auctionDisplayCurrencyForLocale', () => {
  it('maps UI locales', () => {
    expect(auctionDisplayCurrencyForLocale('hu')).toBe('HUF')
    expect(auctionDisplayCurrencyForLocale('ro')).toBe('RON')
    expect(auctionDisplayCurrencyForLocale('en')).toBe('EUR')
    expect(auctionDisplayCurrencyForLocale('de')).toBe('EUR')
  })
})

describe('formatAuctionDualMoney', () => {
  it('shows informative EUR for HUF listing when API rate valid', () => {
    const dual = formatAuctionDualMoney(2000, 'HUF', 'EUR', fxApi, 'hu')
    expect(dual.listing).toMatch(/2[\s\u00a0\u202f]000/)
    expect(dual.informative).toMatch(/€|EUR/)
    expect(joinDualMoney(dual)).toContain('≈')
  })

  it('omits informative when display matches listing', () => {
    const dual = formatAuctionDualMoney(2000, 'HUF', 'HUF', fxApi, 'en')
    expect(dual.informative).toBeUndefined()
  })

  it('omits informative without live API rate', () => {
    const dual = formatAuctionDualMoney(2000, 'HUF', 'EUR', fxFallback, 'en')
    expect(dual.informative).toBeUndefined()
  })

  it('converts HUF to RON', () => {
    const major = convertListingAmountToDisplayMajor(4000, 'HUF', 'RON', fxApi)
    expect(major).toBe(50)
  })
})