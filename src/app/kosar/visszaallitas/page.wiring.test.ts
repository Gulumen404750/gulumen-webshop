import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('abandoned cart restore page', () => {
  const src = readFileSync(join(process.cwd(), 'src/app/kosar/visszaallitas/page.tsx'), 'utf-8')

  it('redirects guests with a coupon to login before checkout', () => {
    expect(src).toMatch(/\/profil\?next=.*fizetes/)
  })

  it('loads the tokenized cart and auto-applies the offer coupon', () => {
    expect(src).toMatch(/\/api\/cart\/restore\?token=/)
    expect(src).toMatch(/mergeLiveCartWithFrozenOffer/)
    expect(src).toMatch(/replaceItems/)
    expect(src).toMatch(/writeTypedCoupon/)
    expect(src).toMatch(/abandoned_cart/)
    expect(src).toMatch(/router\.replace\(next\)/)
    expect(src).toContain("'/kosar'")
  })
})
