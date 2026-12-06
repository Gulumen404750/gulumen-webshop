import { describe, expect, it } from 'vitest'
import { isSamePath } from '@/lib/gulumen-home-link'

describe('isSamePath', () => {
  it('matches auction home with or without trailing slash', () => {
    expect(isSamePath('/auction', '/auction')).toBe(true)
    expect(isSamePath('/auction/', '/auction')).toBe(true)
    expect(isSamePath('/auction/search', '/auction')).toBe(false)
  })

  it('matches shop marketing home', () => {
    expect(isSamePath('/', '/')).toBe(true)
    expect(isSamePath('/shop', '/')).toBe(false)
  })
})