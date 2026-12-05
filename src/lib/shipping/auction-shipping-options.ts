/**
 * Aukciós hirdetés shippingOptions JSON – eladói ingyenes szállítás és módok.
 * Magánszemély hirdetésre a webshop 25 000 Ft küszöb automatikusan NEM vonatkozik.
 */
export type AuctionShippingOptions = {
  sellerOffersFreeShipping?: boolean
  domesticOnly?: boolean
  allowParcelLocker?: boolean
  allowHomeDelivery?: boolean
  allowPersonalPickup?: boolean
  carriers?: string[]
  packageSize?: string
  packageWeightKg?: number
  dispatchDeadlineDays?: number
  note?: string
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
    packageSize: typeof o.packageSize === 'string' ? o.packageSize : undefined,
    packageWeightKg: typeof o.packageWeightKg === 'number' ? o.packageWeightKg : undefined,
    dispatchDeadlineDays: typeof o.dispatchDeadlineDays === 'number' ? o.dispatchDeadlineDays : undefined,
    note: typeof o.note === 'string' ? o.note : undefined,
  }
}

export function isAuctionUserListing(listingKind: string | null | undefined): boolean {
  return (listingKind ?? 'user') === 'user'
}