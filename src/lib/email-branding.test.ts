import { afterEach, describe, expect, it } from 'vitest'
import {
  buildGulumenEmailLogoImg,
  getGulumenEmailLogoUrl,
  getOutgoingEmailBaseUrl,
} from './email-branding'

describe('email-branding', () => {
  const envSnapshot = process.env.NEXT_PUBLIC_APP_URL

  afterEach(() => {
    if (envSnapshot === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = envSnapshot
  })

  it('builds logo img with canonical URL and alt text', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://www.gulumen.com'
    const img = buildGulumenEmailLogoImg()
    expect(img).toContain(`src="${getGulumenEmailLogoUrl()}"`)
    expect(img).toContain('alt="Gulumen"')
    expect(img).toContain('width="60"')
    expect(img).toContain('height="60"')
    expect(img).toContain('display:block')
    expect(getGulumenEmailLogoUrl()).toBe('https://www.gulumen.com/icon.png')
    expect(getOutgoingEmailBaseUrl()).toBe('https://www.gulumen.com')
  })
})