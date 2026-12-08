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

/**
 * Nyilvános eladónév: a profil „Megszólítási név” (User.name), ha van benne nem üres szöveg.
 * Üres vagy csak szóköz esetén a meglévő automatikus eladónév (SellerProfile.displayName) marad.
 * E-mail és @-ot tartalmazó érték egyik szerepben sem jelenhet meg.
 */
export function resolvePublicAuctionSellerName(input: {
  greetingName: string | null | undefined
  automaticName: string | null | undefined
}): string | null {
  return publicSellerDisplayName(input.greetingName) ?? publicSellerDisplayName(input.automaticName)
}

export function resolveAuctionCardSeller(input: {
  listingId: string
  sellerProfileId: string | null | undefined
  sellerDisplayName: string | null | undefined
  greetingName?: string | null
}): ResolvedAuctionCardSeller | null {
  const profileId = (input.sellerProfileId ?? '').trim()
  if (!profileId) return null
  const name = resolvePublicAuctionSellerName({
    greetingName: input.greetingName,
    automaticName: input.sellerDisplayName,
  })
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
  greetingName?: string | null
}): AuctionListingSellerGap | null {
  const listingId = input.listingId
  const profileId = (input.sellerProfileId ?? '').trim() || null
  if (!profileId) {
    return { listingId, sellerProfileId: null, reason: 'missing_profile_id' }
  }
  const publicName = resolvePublicAuctionSellerName({
    greetingName: input.greetingName,
    automaticName: input.sellerDisplayName,
  })
  if (publicName) return null
  const raw = (input.sellerDisplayName ?? '').trim()
  if (raw.includes('@')) {
    return { listingId, sellerProfileId: profileId, reason: 'display_name_looks_like_email' }
  }
  return { listingId, sellerProfileId: profileId, reason: 'missing_display_name' }
}