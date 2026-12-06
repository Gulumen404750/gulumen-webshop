import type { MarketplaceOfferedDelivery } from '@/lib/shipping/marketplace-delivery'
import { isShippingCarrierId } from '@/lib/shipping/carriers'
import { MARKETPLACE_DELIVERY_KINDS } from '@/lib/shipping/marketplace-delivery'

/**
 * Aukciós hirdetés shippingOptions JSON.
 * Régi hirdetések: sellerOffersFreeShipping + note. Újak: offeredDeliveryMethods.
 */
export type AuctionShippingOptions = {
  sellerOffersFreeShipping?: boolean
  domesticOnly?: boolean
  allowParcelLocker?: boolean
  allowHomeDelivery?: boolean
  allowPersonalPickup?: boolean
  carriers?: string[]
  offeredDeliveryMethods?: MarketplaceOfferedDelivery[]
  packageSize?: string
  packageWeightKg?: number
  dispatchDeadlineDays?: number
  note?: string
}

function parseOfferedDeliveryMethods(raw: unknown): MarketplaceOfferedDelivery[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: MarketplaceOfferedDelivery[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const carrierId = typeof o.carrierId === 'string' ? o.carrierId : ''
    const kind = typeof o.kind === 'string' ? o.kind : ''
    if (!isShippingCarrierId(carrierId)) continue
    if (!MARKETPLACE_DELIVERY_KINDS.includes(kind as (typeof MARKETPLACE_DELIVERY_KINDS)[number])) continue
    out.push({ carrierId, kind: kind as MarketplaceOfferedDelivery['kind'] })
  }
  return out.length ? out : undefined
}

export function parseAuctionShippingOptions(raw: unknown): AuctionShippingOptions {
  if (!raw || typeof raw !== 'object') return {}
  const o = raw as Record<string, unknown>
  return {
    sellerOffersFreeShipping: o.sellerOffersFreeShipping === true,
    domesticOnly: o.domesticOnly === true,
    allowParcelLocker: o.allowParcelLocker === true,
    allowHomeDelivery: o.allowHomeDelivery === true,
    allowPersonalPickup: o.allowPersonalPickup === true,
    carriers: Array.isArray(o.carriers) ? o.carriers.map(String) : undefined,
    offeredDeliveryMethods: parseOfferedDeliveryMethods(o.offeredDeliveryMethods),
    packageSize: typeof o.packageSize === 'string' ? o.packageSize : undefined,
    packageWeightKg: typeof o.packageWeightKg === 'number' ? o.packageWeightKg : undefined,
    dispatchDeadlineDays: typeof o.dispatchDeadlineDays === 'number' ? o.dispatchDeadlineDays : undefined,
    note: typeof o.note === 'string' ? o.note : undefined,
  }
}

export function isAuctionUserListing(listingKind: string | null | undefined): boolean {
  return (listingKind ?? 'user') === 'user'
}