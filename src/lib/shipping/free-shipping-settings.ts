import type { ShippingCarrierId } from '@/lib/shipping/carriers'
import type { ShippingChannel } from '@/lib/shipping/channels'
import type { MarketplaceDeliveryKind } from '@/lib/shipping/marketplace-delivery'
export const FREE_SHIPPING_THRESHOLD_HUF_DEFAULT = 25_000
export const STANDARD_SHIPPING_FEE_HUF_DEFAULT = 1_990

export const FREE_SHIPPING_RULES_SETTING_KEY = 'gulumen_free_shipping_rules_v1'

export type ChannelFreeShippingRule = {
  enabled: boolean
  defaultThresholdHuf: number | null
  baseShippingFeeHuf: number
  /** Országonkénti küszöb (webshop / outlet). */
  byCountry?: Record<string, { thresholdHuf: number }>
  /** Futáronként + országonként finomhangolás. */
  byCarrier?: Partial<Record<ShippingCarrierId, Record<string, number>>>
  /** Aukció: platform saját hirdetésre alkalmazható globális küszöb (opcionális). */
  platformListingFreeShippingThresholdHuf?: number | null
  /**
   * Piactér: futár + szállítási mód díjai (HU, Ft). Ha hiányzik, sandbox módban BÉTA alapértelmezés;
   * disabled módban nem jelenik meg aktív ajánlatként.
   */
  deliveryFeesByCarrier?: Partial<
    Record<ShippingCarrierId, Partial<Record<MarketplaceDeliveryKind, number>>>
  >
}

export type FreeShippingRulesConfig = Record<ShippingChannel, ChannelFreeShippingRule>

export const DEFAULT_FREE_SHIPPING_RULES: FreeShippingRulesConfig = {
  shop: {
    enabled: true,
    defaultThresholdHuf: FREE_SHIPPING_THRESHOLD_HUF_DEFAULT,
    baseShippingFeeHuf: STANDARD_SHIPPING_FEE_HUF_DEFAULT,
    byCountry: {
      HU: { thresholdHuf: FREE_SHIPPING_THRESHOLD_HUF_DEFAULT },
    },
    byCarrier: {},
  },
  outlet: {
    enabled: true,
    defaultThresholdHuf: FREE_SHIPPING_THRESHOLD_HUF_DEFAULT,
    baseShippingFeeHuf: STANDARD_SHIPPING_FEE_HUF_DEFAULT,
    byCountry: {
      HU: { thresholdHuf: FREE_SHIPPING_THRESHOLD_HUF_DEFAULT },
    },
    byCarrier: {},
  },
  auction: {
    enabled: true,
    defaultThresholdHuf: null,
    baseShippingFeeHuf: STANDARD_SHIPPING_FEE_HUF_DEFAULT,
    platformListingFreeShippingThresholdHuf: null,
    byCountry: {},
    byCarrier: {},
    deliveryFeesByCarrier: {
      foxpost: { parcel_locker: 1_790 },
      gls: { parcel_locker: 1_990, home_delivery: 2_490 },
      mpl: { parcel_locker: 1_890, home_delivery: 2_390 },
      dpd: { parcel_locker: 1_990, home_delivery: 2_590 },
      packeta: { parcel_locker: 1_690 },
    },
  },
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function mergeFreeShippingRules(partial: unknown): FreeShippingRulesConfig {
  if (!isObject(partial)) return { ...DEFAULT_FREE_SHIPPING_RULES }
  const out = structuredClone(DEFAULT_FREE_SHIPPING_RULES)
  for (const ch of Object.keys(out) as ShippingChannel[]) {
    const raw = partial[ch]
    if (!isObject(raw)) continue
    const base = out[ch]
    if (typeof raw.enabled === 'boolean') base.enabled = raw.enabled
    if (raw.defaultThresholdHuf === null || typeof raw.defaultThresholdHuf === 'number') {
      base.defaultThresholdHuf = raw.defaultThresholdHuf as number | null
    }
    if (typeof raw.baseShippingFeeHuf === 'number' && raw.baseShippingFeeHuf >= 0) {
      base.baseShippingFeeHuf = raw.baseShippingFeeHuf
    }
    if (isObject(raw.byCountry)) {
      base.byCountry = { ...base.byCountry }
      for (const [cc, row] of Object.entries(raw.byCountry)) {
        if (isObject(row) && typeof row.thresholdHuf === 'number') {
          base.byCountry[cc.toUpperCase()] = { thresholdHuf: row.thresholdHuf }
        }
      }
    }
    if (isObject(raw.byCarrier)) {
      base.byCarrier = { ...(base.byCarrier ?? {}) }
      for (const [carrier, map] of Object.entries(raw.byCarrier)) {
        if (!isObject(map)) continue
        const cMap: Record<string, number> = { ...(base.byCarrier?.[carrier as ShippingCarrierId] ?? {}) }
        for (const [cc, n] of Object.entries(map)) {
          if (typeof n === 'number') cMap[cc.toUpperCase()] = n
        }
        base.byCarrier[carrier as ShippingCarrierId] = cMap
      }
    }
    if (
      raw.platformListingFreeShippingThresholdHuf === null ||
      typeof raw.platformListingFreeShippingThresholdHuf === 'number'
    ) {
      base.platformListingFreeShippingThresholdHuf = raw.platformListingFreeShippingThresholdHuf as number | null
    }
    if (isObject(raw.deliveryFeesByCarrier)) {
      base.deliveryFeesByCarrier = { ...(base.deliveryFeesByCarrier ?? {}) }
      for (const [carrier, kinds] of Object.entries(raw.deliveryFeesByCarrier)) {
        if (!isObject(kinds)) continue
        const prev = { ...(base.deliveryFeesByCarrier[carrier as ShippingCarrierId] ?? {}) }
        for (const kind of ['parcel_locker', 'home_delivery'] as const) {
          if (typeof kinds[kind] === 'number' && kinds[kind]! >= 0) {
            prev[kind] = kinds[kind] as number
          }
        }
        base.deliveryFeesByCarrier[carrier as ShippingCarrierId] = prev
      }
    }
  }
  return out
}