/** Shop / Outlet / Auction – külön szállítási és ingyenes küszöb szabályok. */
export const SHIPPING_CHANNELS = ['shop', 'outlet', 'auction'] as const
export type ShippingChannel = (typeof SHIPPING_CHANNELS)[number]

export function isShippingChannel(v: string): v is ShippingChannel {
  return (SHIPPING_CHANNELS as readonly string[]).includes(v)
}