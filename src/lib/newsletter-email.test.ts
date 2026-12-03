import { describe, expect, it } from 'vitest'
import { buildNewsletterConfirmEmailHtml } from './newsletter-email'

describe('newsletter confirm email', () => {
  it('includes Gulumen logo and confirm link', () => {
    const confirmUrl = 'https://gulumen.hu/api/newsletter/confirm?email=test%40example.com'
    const html = buildNewsletterConfirmEmailHtml(confirmUrl, 'https://gulumen.hu')
    expect(html).toContain('alt="Gulumen"')
    expect(html).toContain('https://gulumen.hu/icon.png')
    expect(html).toContain(confirmUrl)
    expect(html).toContain('Megerősítem')
  })
})