import { describe, expect, it } from 'vitest'
import { neutralizeCsvFormula } from '@/lib/csv-safe'
import { escapeCsvField } from '@/lib/orders-csv'
import { splitCsvLine } from '@/lib/csv-parse'
import { parseVariantsCsv } from '@/lib/shop-variants-csv'
import { auctionBidUserMessage } from '@/lib/auction-bid-user-message'
import { rateLimitByEmail } from '@/lib/rate-limit'
import { hashCustomerPasswordResetToken } from '@/lib/customer-password-reset'

describe('medium audit fixes', () => {
  it('KÖ-20: CSV formula cells are neutralized', () => {
    expect(neutralizeCsvFormula('=CMD()')).toBe("'=CMD()")
    expect(escapeCsvField('+361234')).toBe("'+361234")
    expect(escapeCsvField('Kiss Anna')).toBe('Kiss Anna')
  })

  it('KÖ-25: variants CSV requires stock/active and keeps quoted separators', () => {
    const missing = parseVariantsCsv('productId;sku\np1;S1')
    expect(missing.errors[0]).toMatch(/Hiányzó/)
    expect(splitCsvLine('a;"b;c";d', ';')).toEqual(['a', 'b;c', 'd'])
  })

  it('KÖ-36: bid errors use codes, not raw server text', () => {
    expect(auctionBidUserMessage({ code: 'bid_too_low', message: 'Egyedi szöveg' })).toContain(
      'minimum'
    )
  })

  it('KÖ-21: per-email limiter trips after the cap', () => {
    const email = `limit-${Date.now()}@example.com`
    expect(rateLimitByEmail(email, 2, 60_000).ok).toBe(true)
    expect(rateLimitByEmail(email, 2, 60_000).ok).toBe(true)
    expect(rateLimitByEmail(email, 2, 60_000).ok).toBe(false)
  })

  it('KÖ-15: password reset tokens are hashed', () => {
    expect(hashCustomerPasswordResetToken('abc')).toHaveLength(64)
    expect(hashCustomerPasswordResetToken('abc')).not.toBe('abc')
  })
})
