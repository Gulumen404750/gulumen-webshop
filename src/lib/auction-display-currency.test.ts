import { describe, expect, it } from 'vitest'
import {
  auctionDisplayCurrencyForLocale,
  browserRegionCountry,
  convertListingAmountToDisplayMajor,
  defaultAuctionDisplayCurrency,
  formatAuctionDualMoney,
  joinDualMoney,
  resolveVisitorDisplayCurrency,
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

describe('resolveVisitorDisplayCurrency', () => {
  it('uses Hungary, Germany and Romania independently of the UI language', () => {
    expect(resolveVisitorDisplayCurrency({ geoCountry: 'HU', browserLanguage: 'en' })).toBe('HUF')
    expect(resolveVisitorDisplayCurrency({ geoCountry: 'DE', browserLanguage: 'en-US' })).toBe('EUR')
    expect(resolveVisitorDisplayCurrency({ geoCountry: 'RO', browserLanguage: 'en' })).toBe('RON')
    expect(resolveVisitorDisplayCurrency({ browserLanguage: 'en-RO' })).toBe('RON')
  })

  it('keeps a manual currency ahead of country and language', () => {
    expect(
      resolveVisitorDisplayCurrency({
        manualCurrency: 'EUR',
        savedCountry: 'HU',
        geoCountry: 'RO',
        browserLanguage: 'hu-HU',
      })
    ).toBe('EUR')
  })

  it('prefers a saved country over geo and the browser region', () => {
    expect(
      resolveVisitorDisplayCurrency({
        savedCountry: 'HU',
        geoCountry: 'DE',
        browserLanguage: 'de-DE',
      })
    ).toBe('HUF')
  })

  it('keeps an unsupported saved country on the site default', () => {
    expect(
      resolveVisitorDisplayCurrency({
        savedCountry: 'US',
        geoCountry: 'DE',
        browserLanguage: 'de-DE',
      })
    ).toBe('HUF')
  })

  it('ignores a language tag without a region and falls back to HUF', () => {
    expect(browserRegionCountry('en')).toBeNull()
    expect(browserRegionCountry('hu')).toBeNull()
    expect(resolveVisitorDisplayCurrency({ browserLanguage: 'en' })).toBe('HUF')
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
    const joined = joinDualMoney(dual)
    expect(joined.startsWith('≈')).toBe(true)
    expect(joined.indexOf(dual.informative!)).toBeLessThan(joined.indexOf(dual.listing))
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