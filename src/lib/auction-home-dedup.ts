import type { AuctionListingCardData } from '@/lib/auction-catalog'

/** Egy főoldalon ugyanaz az id csak az első szekcióban marad (blokkok közötti dedup). */
export function dedupeHomepageSections(
  sections: ReadonlyArray<{
    key: string
    listings: AuctionListingCardData[]
  }>
): { key: string; listings: AuctionListingCardData[] }[] {
  const seen = new Set<string>()
  return sections.map(({ key, listings }) => ({
    key,
    listings: listings.filter((listing) => {
      if (seen.has(listing.id)) return false
      seen.add(listing.id)
      return true
    }),
  }))
}