import { afterEach, describe, expect, it } from 'vitest'
import { buildLocalizedUrl, getHreflangAlternates } from './hreflang'

describe('hreflang URLs', () => {
  const envSnapshot = process.env.NEXT_PUBLIC_APP_URL

  afterEach(() => {
    if (envSnapshot === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = envSnapshot
  })

  it('builds language URLs on https://www.gulumen.com with the lang query', () => {
    delete process.env.NEXT_PUBLIC_APP_URL
    expect(buildLocalizedUrl('/', '', 'en')).toBe('https://www.gulumen.com/?lang=en')
    expect(buildLocalizedUrl('/termek/kulcs', '', 'de')).toBe(
      'https://www.gulumen.com/termek/kulcs?lang=de'
    )
    const alts = getHreflangAlternates('/')
    expect(alts.map((a) => a.href)).toEqual([
      'https://www.gulumen.com/?lang=hu',
      'https://www.gulumen.com/?lang=en',
      'https://www.gulumen.com/?lang=de',
      'https://www.gulumen.com/?lang=ro',
      'https://www.gulumen.com/?lang=en',
    ])
  })
})
