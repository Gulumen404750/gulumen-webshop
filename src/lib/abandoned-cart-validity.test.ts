import { describe, expect, it } from 'vitest'
import {
  formatAbandonedCartValidityAdmin,
  formatAbandonedCartValidityEmailDate,
} from './abandoned-cart-validity'

describe('abandoned cart validity formatting', () => {
  const fixed = new Date('2026-09-03T12:00:00.000Z')

  it('formats admin datetime in Europe/Budapest', () => {
    const out = formatAbandonedCartValidityAdmin(fixed)
    expect(out).toMatch(/2026/)
    expect(out).not.toBe('—')
  })

  it('formats customer-facing date like the offer email', () => {
    const out = formatAbandonedCartValidityEmailDate(fixed)
    expect(out).toContain('2026')
    expect(out).toMatch(/szeptember|September/i)
  })

  it('returns em dash for missing admin values', () => {
    expect(formatAbandonedCartValidityAdmin(null)).toBe('—')
  })
})