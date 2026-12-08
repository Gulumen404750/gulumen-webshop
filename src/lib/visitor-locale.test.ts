import { describe, expect, it } from 'vitest'
import {
  localeForVisitorCountry,
  localeFromAcceptLanguage,
  resolveRequestLocale,
  resolveVisitorLocale,
} from './visitor-locale'

describe('localeForVisitorCountry', () => {
  it('maps Hungary, Romania, Germany and Austria', () => {
    expect(localeForVisitorCountry('HU')).toBe('hu')
    expect(localeForVisitorCountry('ro')).toBe('ro')
    expect(localeForVisitorCountry('DE')).toBe('de')
    expect(localeForVisitorCountry('AT')).toBe('de')
    expect(localeForVisitorCountry('FR')).toBeNull()
    expect(localeForVisitorCountry('US')).toBeNull()
    expect(localeForVisitorCountry(null)).toBeNull()
  })
})

describe('resolveVisitorLocale', () => {
  it('uses the country language ahead of the browser', () => {
    expect(
      resolveVisitorLocale({ geoCountry: 'RO', browserLanguageTags: ['en-US', 'en'] })
    ).toBe('ro')
    expect(
      resolveVisitorLocale({ geoCountry: 'HU', browserLanguageTags: ['en-GB'] })
    ).toBe('hu')
    expect(
      resolveVisitorLocale({ geoCountry: 'AT', browserLanguageTags: ['en'] })
    ).toBe('de')
  })

  it('keeps a manual language ahead of the IP country', () => {
    expect(
      resolveVisitorLocale({
        manualLocale: 'en',
        savedCountry: 'HU',
        geoCountry: 'RO',
        browserLanguageTags: ['ro-RO'],
      })
    ).toBe('en')
  })

  it('prefers a saved country over the IP country', () => {
    expect(
      resolveVisitorLocale({
        savedCountry: 'HU',
        geoCountry: 'DE',
        browserLanguageTags: ['de-DE'],
      })
    ).toBe('hu')
  })

  it('uses the browser language when the country has no supported language', () => {
    expect(
      resolveVisitorLocale({ geoCountry: 'US', browserLanguageTags: ['de-DE', 'en'] })
    ).toBe('de')
    expect(
      resolveVisitorLocale({ geoCountry: null, browserLanguageTags: ['en-US'] })
    ).toBe('en')
  })
})

describe('resolveRequestLocale', () => {
  it('ignores a locale cookie that was not chosen by hand', () => {
    expect(
      resolveRequestLocale({
        localeCookie: 'hu',
        geoCountry: 'RO',
        acceptLanguage: 'en-US,en;q=0.8',
      })
    ).toBe('ro')
  })

  it('honors a manual locale cookie and the lang query', () => {
    expect(
      resolveRequestLocale({
        localeCookie: 'en',
        localeMode: 'manual',
        geoCountry: 'RO',
      })
    ).toBe('en')
    expect(
      resolveRequestLocale({
        langParam: 'de',
        geoCountry: 'HU',
      })
    ).toBe('de')
  })

  it('reads the browser language from Accept-Language when the country is unknown', () => {
    expect(localeFromAcceptLanguage('en-US,en;q=0.9,ro;q=0.2')).toBe('en')
    expect(localeFromAcceptLanguage('fr-FR,fr;q=0.8,hu;q=0.7')).toBe('en')
    expect(
      resolveRequestLocale({
        geoCountry: 'US',
        acceptLanguage: 'de-AT,de;q=0.9,en;q=0.5',
      })
    ).toBe('de')
  })
})
