import type { ShippingCarrierId } from '@/lib/shipping/carriers'
import type { ShippingChannel } from '@/lib/shipping/channels'
import {
  DEFAULT_FREE_SHIPPING_RULES,
  FREE_SHIPPING_THRESHOLD_HUF_DEFAULT,
  STANDARD_SHIPPING_FEE_HUF_DEFAULT,
  type FreeShippingRulesConfig,
  mergeFreeShippingRules,
} from '@/lib/shipping/free-shipping-settings'

export { FREE_SHIPPING_THRESHOLD_HUF_DEFAULT, STANDARD_SHIPPING_FEE_HUF_DEFAULT }

export type ShippingQuoteInput = {
  channel: ShippingChannel
  merchandiseTotalHuf: number
  countryCode?: string
  carrierId?: ShippingCarrierId
  hasItems?: boolean
  /** Aukció: magánszemély eladó külön vállal ingyenes szállítást. */
  sellerOffersFreeShipping?: boolean
  /** Aukció user listing – a webshop globális küszöb NEM vonatkozik. */
  auctionUserListing?: boolean
  rules?: FreeShippingRulesConfig
}

function normCountry(code?: string): string {
  return (code ?? 'HU').trim().toUpperCase() || 'HU'
}

export function resolveFreeShippingThresholdHuf(input: ShippingQuoteInput): number | null {
  const rules = input.rules ?? DEFAULT_FREE_SHIPPING_RULES
  const channel = rules[input.channel]
  if (!channel?.enabled) return null

  if (input.channel === 'auction') {
    if (input.auctionUserListing && !input.sellerOffersFreeShipping) return null
    if (input.sellerOffersFreeShipping) return 0
    const t = channel.defaultThresholdHuf
    return t == null ? null : t
  }

  const country = normCountry(input.countryCode)
  const carrier = input.carrierId

  if (carrier && channel.byCarrier?.[carrier]?.[country] != null) {
    return channel.byCarrier[carrier][country]!
  }
  if (channel.byCountry?.[country]?.thresholdHuf != null) {
    return channel.byCountry[country].thresholdHuf
  }
  return channel.defaultThresholdHuf ?? FREE_SHIPPING_THRESHOLD_HUF_DEFAULT
}

export function resolveBaseShippingFeeHuf(input: ShippingQuoteInput): number {
  const rules = input.rules ?? DEFAULT_FREE_SHIPPING_RULES
  const channel = rules[input.channel]
  return channel?.baseShippingFeeHuf ?? STANDARD_SHIPPING_FEE_HUF_DEFAULT
}

export function computeShippingFeeHuf(input: ShippingQuoteInput): number {
  const hasItems = input.hasItems ?? input.merchandiseTotalHuf > 0
  const merchandise = Math.max(0, input.merchandiseTotalHuf)
  const baseFee = resolveBaseShippingFeeHuf(input)

  if (merchandise <= 0) return hasItems ? baseFee : 0

  if (input.channel === 'auction' && input.auctionUserListing) {
    if (input.sellerOffersFreeShipping) return 0
    const threshold = resolveFreeShippingThresholdHuf(input)
    if (threshold == null) return baseFee
    if (threshold === 0) return 0
    if (merchandise >= threshold) return 0
    return baseFee
  }

  const threshold = resolveFreeShippingThresholdHuf(input)
  if (threshold == null) return baseFee
  if (merchandise >= threshold) return 0
  return baseFee
}

export function computeFreeShippingRemainingHuf(input: ShippingQuoteInput): number {
  const merchandise = Math.max(0, input.merchandiseTotalHuf)
  if (input.channel === 'auction' && input.auctionUserListing && !input.sellerOffersFreeShipping) {
    return 0
  }
  const threshold = resolveFreeShippingThresholdHuf(input)
  if (threshold == null || threshold <= 0) return 0
  if (merchandise >= threshold) return 0
  return threshold - merchandise
}

/** Webshop checkout kompat – alap HU, shop csatorna. */
export function computeShippingHuf(
  merchandiseTotalHuf: number,
  options?: {
    hasItems?: boolean
    countryCode?: string
    carrierId?: ShippingCarrierId
    channel?: ShippingChannel
    rules?: FreeShippingRulesConfig
  }
): number {
  return computeShippingFeeHuf({
    channel: options?.channel ?? 'shop',
    merchandiseTotalHuf,
    countryCode: options?.countryCode,
    carrierId: options?.carrierId,
    hasItems: options?.hasItems,
    rules: options?.rules,
  })
}

export function computeFreeShippingRemainingForShop(
  merchandiseTotalHuf: number,
  options?: { countryCode?: string; carrierId?: ShippingCarrierId; rules?: FreeShippingRulesConfig }
): number {
  return computeFreeShippingRemainingHuf({
    channel: 'shop',
    merchandiseTotalHuf,
    countryCode: options?.countryCode,
    carrierId: options?.carrierId,
    rules: options?.rules,
  })
}

export { mergeFreeShippingRules }