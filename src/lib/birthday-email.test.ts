import { describe, expect, it } from 'vitest'
import { buildBirthdayCouponEmailHtml } from './birthday-email'

describe('birthday coupon email', () => {
  it('includes Gulumen logo header', () => {
    const html = buildBirthdayCouponEmailHtml({
      greeting: 'Kedves Teszt!',
      percent: 15,
      couponCode: 'BDAY-TEST',
      validUntilHu: '2026. 12. 31.',
      shopUrl: 'https://gulumen.hu/termekek',
      footerHtml: '',
    })
    expect(html).toContain('alt="Gulumen"')
    expect(html).toContain('/icon.png')
    expect(html).toMatch(/src="[^"]+\/icon\.png"/)
    expect(html).toContain('BDAY-TEST')
  })
})