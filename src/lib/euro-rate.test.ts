import { describe, expect, it } from 'vitest'
import { FALLBACK_HUF_PER_EUR, getConfiguredHufPerEur, hufToEur } from '@/lib/euro-rate'

describe('euro-rate', () => {
  it('fallback rate is positive', () => {
    expect(FALLBACK_HUF_PER_EUR).toBeGreaterThan(0)
  })

  it('hufToEur uses rate', () => {
    expect(hufToEur(395, 395)).toBe(1)
  })

  it('getConfiguredHufPerEur respects FX env when set', () => {
    const prev = process.env.FX_HUF_PER_EUR
    process.env.FX_HUF_PER_EUR = '400'
    expect(getConfiguredHufPerEur()).toBe(400)
    process.env.FX_HUF_PER_EUR = prev
  })
})