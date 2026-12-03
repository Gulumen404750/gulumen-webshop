import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('gift claim client auth wiring', () => {
  const src = readFileSync(
    join(process.cwd(), 'src/app/claim/[token]/GiftPointClaimClient.tsx'),
    'utf-8'
  )

  it('previews redeemable codes and redirects unauthenticated owners to login', () => {
    expect(src).toContain('/api/codes/preview')
    expect(src).toContain('coupon_login_required')
    expect(src).toContain('requiresLogin')
    expect(src).toMatch(/router\.replace\(loginNextPath/)
    expect(src).not.toContain('/api/gift-points/claim?token=')
  })

  it('auto-redeems after login when opened from email link', () => {
    expect(src).toContain('autoRedeemWhenLoggedIn')
  })
})