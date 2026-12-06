import type { ShippingCarrierId } from '@/lib/shipping/carriers'

/** Piactér: csomagautomata / csomagpont vs futár házhoz. */
export const MARKETPLACE_DELIVERY_KINDS = ['parcel_locker', 'home_delivery'] as const
export type MarketplaceDeliveryKind = (typeof MARKETPLACE_DELIVERY_KINDS)[number]

export type MarketplaceOfferedDelivery = {
  carrierId: ShippingCarrierId
  kind: MarketplaceDeliveryKind
}

export const MARKETPLACE_DELIVERY_KIND_LABELS: Record<MarketplaceDeliveryKind, string> = {
  parcel_locker: 'Csomagpont / automata',
  home_delivery: 'Házhozszállítás',
}

/** Mely futár mely módot támogatja a piactéren (HU). */
export const MARKETPLACE_CARRIER_CAPABILITIES: Record<
  ShippingCarrierId,
  readonly MarketplaceDeliveryKind[]
> = {
  foxpost: ['parcel_locker'],
  packeta: ['parcel_locker'],
  gls: ['parcel_locker', 'home_delivery'],
  mpl: ['parcel_locker', 'home_delivery'],
  dpd: ['parcel_locker', 'home_delivery'],
}

export function deliveryMethodKey(carrierId: ShippingCarrierId, kind: MarketplaceDeliveryKind): string {
  return `${carrierId}:${kind}`
}

export function parseDeliveryMethodKey(key: string): MarketplaceOfferedDelivery | null {
  const idx = key.indexOf(':')
  if (idx <= 0) return null
  const carrierId = key.slice(0, idx) as ShippingCarrierId
  const kind = key.slice(idx + 1) as MarketplaceDeliveryKind
  if (!MARKETPLACE_DELIVERY_KINDS.includes(kind)) return null
  return { carrierId, kind }
}