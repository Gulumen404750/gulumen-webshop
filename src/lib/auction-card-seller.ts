/**
 * Nyilvános eladónév a katalógus-kártyákhoz — tárolt SellerProfile kapcsolatból, e-mail nélkül.
 */

export type ResolvedAuctionCardSeller = {
  sellerProfileId: string
  sellerName: string
}

export function publicSellerDisplayName(displayName: string | null | undefined): string | null {
  const t = (displayName ?? '').trim()
  if (t.length < 1) return null
  if (t.includes('@')) return null
  return t
}

export function resolveAuctionCardSeller(input: {
  listingId: string
  sellerProfileId: string | null | undefined
  sellerDisplayName: string | null | undefined
}): ResolvedAuctionCardSeller | null {
  const profileId = (input.sellerProfileId ?? '').trim()
  if (!profileId) return null
  const name = publicSellerDisplayName(input.sellerDisplayName)
  if (!name) return null
  return { sellerProfileId: profileId, sellerName: name }
}

export type AuctionListingSellerGap = {
  listingId: string
  sellerProfileId: string | null
  reason: 'missing_profile_id' | 'missing_display_name' | 'display_name_looks_like_email'
}

export function classifyListingSellerGap(input: {
  listingId: string
  sellerProfileId: string | null | undefined
  sellerDisplayName: string | null | undefined
}): AuctionListingSellerGap | null {
  const listingId = input.listingId
  const profileId = (input.sellerProfileId ?? '').trim() || null
  if (!profileId) {
    return { listingId, sellerProfileId: null, reason: 'missing_profile_id' }
  }
  const raw = (input.sellerDisplayName ?? '').trim()
  if (!raw) {
    return { listingId, sellerProfileId: profileId, reason: 'missing_display_name' }
  }
  if (raw.includes('@')) {
    return { listingId, sellerProfileId: profileId, reason: 'display_name_looks_like_email' }
  }
  return null
}