import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('codes preview API', () => {
  const src = readFileSync(join(process.cwd(), 'src/app/api/codes/preview/route.ts'), 'utf-8')

  it('uses lookupRedeemableCode without claiming', () => {
    expect(src).toContain('lookupRedeemableCode')
    expect(src).not.toContain('claimCouponForUser')
    expect(src).toContain('requiresLogin')
  })
})