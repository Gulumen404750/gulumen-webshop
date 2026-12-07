import { describe, expect, it } from 'vitest'
import { dedupeHomepageSections } from '@/lib/auction-home-dedup'
import type { AuctionListingCardData } from '@/lib/auction-catalog'

function card(id: string, title: string): AuctionListingCardData {
  return {
    id,
    title,
    coverImage: null,
    images: [],
    brand: null,
    size: null,
    conditionLabel: null,
    startPriceHuf: 1000,
    currentPriceHuf: 0,
    bidIncrementHuf: null,
    buyNowPriceHuf: null,
    saleMode: 'auction',
    endsAt: new Date().toISOString(),
    bidCount: 0,
    listingKind: 'user',
    sellerProfileId: 'seller-test',
    sellerName: 'S',
    sellerRatingAvg: null,
    category: null,
  }
}

describe('dedupeHomepageSections', () => {
  it('keeps same title when ids differ', () => {
    const a = card('id-a', 'Lakás')
    const b = card('id-b', 'Lakás')
    const [first, second] = dedupeHomepageSections([
      { key: 'new', listings: [a] },
      { key: 'popular', listings: [b] },
    ])
    expect(first.listings).toHaveLength(1)
    expect(second.listings).toHaveLength(1)
  })

  it('drops duplicate id across sections', () => {
    const shared = card('same', 'táska')
    const [first, second] = dedupeHomepageSections([
      { key: 'new', listings: [shared] },
      { key: 'popular', listings: [shared] },
    ])
    expect(first.listings).toHaveLength(1)
    expect(second.listings).toHaveLength(0)
  })
})