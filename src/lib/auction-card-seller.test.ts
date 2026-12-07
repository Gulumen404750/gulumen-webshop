import { describe, expect, it } from 'vitest'
import {
  classifyListingSellerGap,
  publicSellerDisplayName,
  resolveAuctionCardSeller,
} from '@/lib/auction-card-seller'

describe('auction card seller resolution', () => {
  it('rejects email as public display name', () => {
    expect(publicSellerDisplayName('elado@example.com')).toBeNull()
    expect(
      resolveAuctionCardSeller({
        listingId: 'x',
        sellerProfileId: 'prof1',
        sellerDisplayName: 'elado@example.com',
      })
    ).toBeNull()
  })

  it('resolves stored profile id and display name', () => {
    expect(
      resolveAuctionCardSeller({
        listingId: 'lst1',
        sellerProfileId: 'prof1',
        sellerDisplayName: 'lauti404750',
      })
    ).toEqual({ sellerProfileId: 'prof1', sellerName: 'lauti404750' })
  })

  it('classifies gaps without inventing a seller', () => {
    expect(
      classifyListingSellerGap({
        listingId: 'a',
        sellerProfileId: '',
        sellerDisplayName: 'Név',
      })?.reason
    ).toBe('missing_profile_id')
    expect(
      classifyListingSellerGap({
        listingId: 'b',
        sellerProfileId: 'p',
        sellerDisplayName: '',
      })?.reason
    ).toBe('missing_display_name')
  })
})