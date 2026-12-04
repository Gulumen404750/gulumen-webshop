/**
 * Egyetlen forrás a vásárlónak ígért szállítási ablakokhoz.
 * A számokat csak itt kell módosítani: a felületek a `{stockMin}` / `{madeMin}` /
 * `{srcMin}` helyőrzőket a `t()` fordítás tölti ki.
 *
 * Alapértelmezés (tulajdonosi megerősítésre vár):
 * A látható kínálat 3D nyomtatott, rendelésre készülő termék. A kosár ezeket
 * már a „Rendelésre készülő termékek” blokkba teszi (`is3DProduct`), és ott
 * 5–10 munkanap szerepelt. Ez a legvédhetőbb alap a korábbi, egymásnak ellentmondó
 * feladási és szállítási ígéretek közül.
 * A nem 3D raktárkészlet órában mért feladása és az egyedi beszerzés munkanapos
 * ablaka külön típus marad, hogy ne keveredjen a 3D ígérettel.
 */
export const DELIVERY_WINDOWS = {
  inStockDispatchHours: { min: 24, max: 48 },
  madeToOrderBusinessDays: { min: 5, max: 10 },
  sourcingBusinessDays: { min: 7, max: 14 },
} as const

export type DeliveryKind = 'made_to_order' | 'in_stock' | 'sourcing'

const PHRASE_KEY: Record<DeliveryKind, string> = {
  made_to_order: 'delivery.madeToOrder',
  in_stock: 'delivery.inStock',
  sourcing: 'delivery.sourcing',
}

export function deliveryTimeParams(): Record<string, number> {
  return {
    stockMin: DELIVERY_WINDOWS.inStockDispatchHours.min,
    stockMax: DELIVERY_WINDOWS.inStockDispatchHours.max,
    madeMin: DELIVERY_WINDOWS.madeToOrderBusinessDays.min,
    madeMax: DELIVERY_WINDOWS.madeToOrderBusinessDays.max,
    srcMin: DELIVERY_WINDOWS.sourcingBusinessDays.min,
    srcMax: DELIVERY_WINDOWS.sourcingBusinessDays.max,
  }
}

export function deliveryPhraseKey(kind: DeliveryKind): string {
  return PHRASE_KEY[kind]
}

export function deliveryPhraseKeyForProduct(
  product: { type?: string | null; category?: string | null } | null | undefined
): string {
  return deliveryPhraseKey(deliveryKindForProduct(product) ?? 'made_to_order')
}

/** 3D nyomtatott termék = rendelésre készül; sourcing_deal = egyedi beszerzés. Ismeretlen termék kimarad. */
export function deliveryKindForProduct(
  product: { type?: string | null; category?: string | null } | null | undefined
): DeliveryKind | null {
  if (!product) return null
  if (product.type === 'sourcing_deal') return 'sourcing'
  if (product.category?.startsWith('3d-')) return 'made_to_order'
  if (!product.type && !product.category) return null
  return 'in_stock'
}

export function deliveryKindsForProducts(
  products: Array<{ type?: string | null; category?: string | null } | null | undefined>
): DeliveryKind[] {
  const order: DeliveryKind[] = ['made_to_order', 'in_stock', 'sourcing']
  const present = new Set(
    products
      .map((product) => deliveryKindForProduct(product))
      .filter((kind): kind is DeliveryKind => kind != null)
  )
  return order.filter((kind) => present.has(kind))
}
