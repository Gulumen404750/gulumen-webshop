/** Előkészített futárszolgálatok – valódi feladás csak szerződés + env után. */
export const SHIPPING_CARRIER_IDS = ['foxpost', 'packeta', 'gls', 'mpl', 'dpd'] as const
export type ShippingCarrierId = (typeof SHIPPING_CARRIER_IDS)[number]

export const SHIPPING_CARRIER_LABELS: Record<ShippingCarrierId, string> = {
  foxpost: 'FOXPOST',
  packeta: 'Packeta',
  gls: 'GLS',
  mpl: 'MPL (Magyar Posta)',
  dpd: 'DPD',
}

export function isShippingCarrierId(v: string): v is ShippingCarrierId {
  return (SHIPPING_CARRIER_IDS as readonly string[]).includes(v)
}