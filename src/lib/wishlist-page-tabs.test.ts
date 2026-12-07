import { describe, expect, it } from 'vitest'
import { parseWishlistPageTab, wishlistPageHref } from '@/lib/wishlist-page-tabs'

describe('wishlist-page-tabs', () => {
  it('parses shop by default', () => {
    expect(parseWishlistPageTab(null)).toBe('shop')
    expect(parseWishlistPageTab('shop')).toBe('shop')
    expect(parseWishlistPageTab('other')).toBe('shop')
  })

  it('parses auction tab', () => {
    expect(parseWishlistPageTab('auction')).toBe('auction')
  })

  it('builds hrefs with tab query', () => {
    expect(wishlistPageHref('shop')).toBe('/kedvencek?tab=shop')
    expect(wishlistPageHref('auction')).toBe('/kedvencek?tab=auction')
  })
})