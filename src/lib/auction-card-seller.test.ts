import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  classifyListingSellerGap,
  publicSellerDisplayName,
  resolveAuctionCardSeller,
  resolvePublicAuctionSellerName,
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

  it('uses the profile greeting name and keeps the seller profile id', () => {
    const filled = resolvePublicAuctionSellerName({
      greetingName: '  Gábor  ',
      automaticName: 'lauti404750',
    })
    expect(filled).toBe('Gábor')
    expect(
      resolveAuctionCardSeller({
        listingId: 'lst1',
        sellerProfileId: 'prof1',
        sellerDisplayName: 'lauti404750',
        greetingName: '  Gábor  ',
      })
    ).toEqual({ sellerProfileId: 'prof1', sellerName: 'Gábor' })
  })

  it('keeps the automatic seller name when the greeting name is empty or whitespace', () => {
    for (const greetingName of ['', '   ', '\n\t', null]) {
      expect(
        resolvePublicAuctionSellerName({
          greetingName,
          automaticName: 'lauti404750',
        })
      ).toBe('lauti404750')
    }
  })

  it('follows a later greeting-name change without a new listing or a new profile id', () => {
    const before = resolveAuctionCardSeller({
      listingId: 'old-listing',
      sellerProfileId: 'prof1',
      sellerDisplayName: 'lauti404750',
      greetingName: '',
    })
    const after = resolveAuctionCardSeller({
      listingId: 'old-listing',
      sellerProfileId: 'prof1',
      sellerDisplayName: 'lauti404750',
      greetingName: 'Anna',
    })
    expect(before).toEqual({ sellerProfileId: 'prof1', sellerName: 'lauti404750' })
    expect(after).toEqual({ sellerProfileId: 'prof1', sellerName: 'Anna' })
    expect(after?.sellerProfileId).toBe(before?.sellerProfileId)
  })

  it('does not publish an email address as the greeting name or as the fallback', () => {
    expect(
      resolvePublicAuctionSellerName({
        greetingName: 'elado@example.com',
        automaticName: 'lauti404750',
      })
    ).toBe('lauti404750')
    expect(
      resolvePublicAuctionSellerName({
        greetingName: '   ',
        automaticName: 'elado@example.com',
      })
    ).toBeNull()
    expect(
      resolveAuctionCardSeller({
        listingId: 'lst1',
        sellerProfileId: 'prof1',
        sellerDisplayName: 'elado@example.com',
        greetingName: 'elado@example.com',
      })
    ).toBeNull()
  })

  it('reads the greeting name on the card, the listing page, and the seller profile', () => {
    const catalog = readFileSync(join(process.cwd(), 'src/lib/auction-catalog.ts'), 'utf-8')
    const listing = readFileSync(join(process.cwd(), 'src/lib/auction-service.ts'), 'utf-8')
    const profile = readFileSync(join(process.cwd(), 'src/lib/auction-seller-public.ts'), 'utf-8')
    for (const src of [catalog, listing, profile]) {
      expect(src).toMatch(/user:\s*\{\s*select:\s*\{[^}]*name:\s*true/)
      expect(src).toContain('greetingName:')
      expect(src).not.toContain('select: { email: true }')
    }
    expect(listing).toContain('resolvePublicAuctionSellerName')
    expect(profile).toContain('resolvePublicAuctionSellerName')
    expect(catalog).toContain('resolveAuctionCardSeller')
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