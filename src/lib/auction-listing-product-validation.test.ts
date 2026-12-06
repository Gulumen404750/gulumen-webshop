import { describe, expect, it } from 'vitest'
import {
  auctionListingCreateErrorTarget,
  isNonEmptyListingText,
  validateAuctionListingProductFields,
} from '@/lib/auction-listing-product-validation'

describe('auction-listing-product-validation', () => {
  it('rejects whitespace-only title and description', () => {
    expect(isNonEmptyListingText('   ')).toBe(false)
    const r = validateAuctionListingProductFields({ title: '  ', description: 'ok' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.firstInvalidField).toBe('title')
  })

  it('title checked before description', () => {
    const r = validateAuctionListingProductFields({ title: '', description: '' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.firstInvalidField).toBe('title')
  })

  it('maps API errors to wizard step', () => {
    expect(auctionListingCreateErrorTarget('listing_description_required')).toEqual({
      wizardStep: 1,
      field: 'description',
    })
    expect(auctionListingCreateErrorTarget('shipping_methods_required')?.wizardStep).toBe(3)
  })
})