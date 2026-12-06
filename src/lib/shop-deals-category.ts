/** Query param érték: /shop?kategoria=akcios – URL-ben megmarad frissítés után is. */
export const SHOP_DEALS_KATEGORIA_QUERY = 'akcios'

/** Belső ShopContent szűrő azonosító (nem termék category mező). */
export const SHOP_DEALS_VIEW_ID = '__deals__'

export function isShopDealsKategoria(raw: string | null | undefined): boolean {
  return (raw ?? '').trim() === SHOP_DEALS_KATEGORIA_QUERY
}

export function shopDealsListHref(listBasePath = '/shop'): string {
  return `${listBasePath}?kategoria=${SHOP_DEALS_KATEGORIA_QUERY}`
}