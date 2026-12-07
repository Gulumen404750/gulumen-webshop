import { describe, expect, it } from 'vitest'
import { detectAuctionListingSourceLocale } from '@/lib/auction-listing-locale-detect'

describe('detectAuctionListingSourceLocale', () => {
  it('detects Hungarian listing copy', () => {
    expect(
      detectAuctionListingSourceLocale(
        'Fekete hátizsák',
        'Stílusos fekete hátizsák, roll-top záródással.'
      )
    ).toBe('hu')
  })

  it('detects English listing copy', () => {
    expect(
      detectAuctionListingSourceLocale('Black backpack', 'Stylish black backpack with roll-top closure.')
    ).toBe('en')
  })

  it('detects Romanian listing copy', () => {
    expect(detectAuctionListingSourceLocale('Geantă', 'Geantă nouă pentru femei, mărime M.')).toBe('ro')
  })
})