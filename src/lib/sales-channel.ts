import { AUCTION_BASE_PATH, SHOP_BASE_PATH } from '@/lib/shop-routes'

export type SalesChannel = 'shop' | 'auction'

/** Aktív értékesítési csatorna – mindig az URL alapján. */
export function getSalesChannelFromPathname(pathname: string | null | undefined): SalesChannel {
  const p = pathname ?? ''
  if (p === AUCTION_BASE_PATH || p.startsWith(`${AUCTION_BASE_PATH}/`)) return 'auction'
  if (p.startsWith('/profil/aukcio')) return 'auction'
  return 'shop'
}

export function shopHomeHref(): string {
  return SHOP_BASE_PATH
}

export function auctionHomeHref(): string {
  return AUCTION_BASE_PATH
}