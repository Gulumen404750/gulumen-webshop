export type WishlistPageTab = 'shop' | 'auction'

export const WISHLIST_TAB_QUERY = 'tab'

export function parseWishlistPageTab(raw: string | null | undefined): WishlistPageTab {
  if (raw === 'auction') return 'auction'
  return 'shop'
}

export function wishlistPageHref(tab: WishlistPageTab = 'shop'): string {
  return tab === 'auction' ? '/kedvencek?tab=auction' : '/kedvencek?tab=shop'
}