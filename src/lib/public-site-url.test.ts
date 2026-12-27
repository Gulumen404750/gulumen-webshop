import { afterEach, describe, expect, it } from 'vitest'
import { getPublicSiteUrl, publicCanonicalUrl, PUBLIC_SITE_FALLBACK_URL } from './public-site-url'

describe('public site URL', () => {
  const envSnapshot = process.env.NEXT_PUBLIC_APP_URL

  afterEach(() => {
    if (envSnapshot === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = envSnapshot
  })

  it('falls back to https://www.gulumen.com', () => {
    delete process.env.NEXT_PUBLIC_APP_URL
    expect(PUBLIC_SITE_FALLBACK_URL).toBe('https://www.gulumen.com')
    expect(getPublicSiteUrl()).toBe('https://www.gulumen.com')
    expect(publicCanonicalUrl('/')).toBe('https://www.gulumen.com')
    expect(publicCanonicalUrl('/visszakuldes')).toBe('https://www.gulumen.com/visszakuldes')
  })
})
