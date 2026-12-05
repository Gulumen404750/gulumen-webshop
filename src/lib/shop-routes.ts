export const SHOP_BASE_PATH = '/shop'
export const AUCTION_BASE_PATH = '/auction'
export const ACCOUNT_BASE_PATH = '/account'

export type ShopSegment = 'all' | '3d-printing' | 'outlet'

const SEGMENT_PATH: Record<Exclude<ShopSegment, 'all'>, string> = {
  '3d-printing': `${SHOP_BASE_PATH}/3d-printing`,
  outlet: `${SHOP_BASE_PATH}/outlet`,
}

export function shopListPath(segment: ShopSegment = 'all'): string {
  if (segment === 'all') return SHOP_BASE_PATH
  return SEGMENT_PATH[segment]
}