import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('AbandonedCartsSection admin validity', () => {
  const src = readFileSync(
    join(process.cwd(), 'src/app/admin/dashboard/abandoned-carts/AbandonedCartsSection.tsx'),
    'utf-8'
  )

  it('shows restore link and coupon expiry after send', () => {
    expect(src).toContain('formatAbandonedCartValidityAdmin')
    expect(src).toContain('restoreExpiresAt')
    expect(src).toContain('lastOfferValidUntil')
    expect(src).toContain('visszaállító link érvényes')
  })
})