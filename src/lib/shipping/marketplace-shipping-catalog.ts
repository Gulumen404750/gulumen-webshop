import { SHIPPING_CARRIER_IDS, SHIPPING_CARRIER_LABELS, type ShippingCarrierId } from '@/lib/shipping/carriers'
import { getCourierProviderConfigs } from '@/lib/shipping/courier-registry'
import type { CourierMode } from '@/lib/shipping/courier-provider'
import {
  MARKETPLACE_CARRIER_CAPABILITIES,
  MARKETPLACE_DELIVERY_KIND_LABELS,
  type MarketplaceDeliveryKind,
  type MarketplaceOfferedDelivery,
} from '@/lib/shipping/marketplace-delivery'
import {
  DEFAULT_FREE_SHIPPING_RULES,
  type FreeShippingRulesConfig,
  mergeFreeShippingRules,
} from '@/lib/shipping/free-shipping-settings'
import { computeShippingFeeHuf } from '@/lib/shipping/free-shipping-rules'

export type MarketplaceDeliveryOptionView = {
  carrierId: ShippingCarrierId
  carrierLabel: string
  kind: MarketplaceDeliveryKind
  kindLabel: string
  feeHuf: number | null
  active: boolean
  inactiveReason?: string
  courierMode: CourierMode
}

export type MarketplaceShippingCatalog = {
  countryCode: string
  options: MarketplaceDeliveryOptionView[]
  integrationNotes: string[]
}

function simulatedBetaFeeHuf(kind: MarketplaceDeliveryKind, weightKg = 1): number {
  const base = 1_490 + Math.round(weightKg * 120)
  return kind === 'home_delivery' ? base + 500 : base
}

function resolveConfiguredFeeHuf(
  rules: FreeShippingRulesConfig,
  carrierId: ShippingCarrierId,
  kind: MarketplaceDeliveryKind
): number | null {
  const fromAdmin = rules.auction.deliveryFeesByCarrier?.[carrierId]?.[kind]
  if (typeof fromAdmin === 'number' && fromAdmin >= 0) return fromAdmin
  return null
}

/** Piactéri szállítási díj – a vevő mindig fizeti a termék árán felül (nincs webshop küszöb). */
export function quoteMarketplaceDeliveryFeeHuf(
  carrierId: ShippingCarrierId,
  kind: MarketplaceDeliveryKind,
  options?: { rules?: FreeShippingRulesConfig; weightKg?: number }
): number | null {
  const rules = options?.rules ?? DEFAULT_FREE_SHIPPING_RULES
  const configs = getCourierProviderConfigs()
  const mode = configs.find((c) => c.carrierId === carrierId)?.mode ?? 'disabled'
  if (mode === 'disabled') return null

  const configured = resolveConfiguredFeeHuf(rules, carrierId, kind)
  if (configured != null) return configured
  if (mode === 'sandbox' || mode === 'live') {
    return simulatedBetaFeeHuf(kind, options?.weightKg ?? 1)
  }
  return null
}

export function buildMarketplaceShippingCatalog(options?: {
  rules?: FreeShippingRulesConfig
  countryCode?: string
}): MarketplaceShippingCatalog {
  const rules = options?.rules ?? DEFAULT_FREE_SHIPPING_RULES
  const countryCode = (options?.countryCode ?? 'HU').toUpperCase()
  const configs = getCourierProviderConfigs()
  const integrationNotes: string[] = []
  const optionsOut: MarketplaceDeliveryOptionView[] = []

  for (const carrierId of SHIPPING_CARRIER_IDS) {
    const courierMode = configs.find((c) => c.carrierId === carrierId)?.mode ?? 'disabled'
    const carrierLabel = SHIPPING_CARRIER_LABELS[carrierId]
    for (const kind of MARKETPLACE_CARRIER_CAPABILITIES[carrierId]) {
      let inactiveReason: string | undefined
      let feeHuf: number | null = null
      let active = false

      if (courierMode === 'disabled') {
        inactiveReason = `Nincs bekötve – állítsd be a SHIPPING_${carrierId.toUpperCase()}_MODE=sandbox vagy live env változót és a futárszerződést.`
      } else {
        feeHuf = quoteMarketplaceDeliveryFeeHuf(carrierId, kind, { rules })
        if (feeHuf == null) {
          inactiveReason =
            'Nincs beállított díj – add meg az admin Szállítás JSON auction.deliveryFeesByCarrier szekciójában.'
        } else {
          active = true
        }
      }

      if (courierMode === 'sandbox' && active) {
        integrationNotes.push(
          `${carrierLabel} (${MARKETPLACE_DELIVERY_KIND_LABELS[kind]}): BÉTA – szimulált adapter, valódi csomagfeladás és csomagpont-választó még nincs élesen.`
        )
      }
      if (courierMode === 'live' && active) {
        integrationNotes.push(
          `${carrierLabel}: LIVE env beállítva, de a valódi label/tracking API implementáció még hiányzik a kódban (csak szerződés után engedélyezett).`
        )
      }

      optionsOut.push({
        carrierId,
        carrierLabel,
        kind,
        kindLabel: MARKETPLACE_DELIVERY_KIND_LABELS[kind],
        feeHuf,
        active,
        inactiveReason,
        courierMode,
      })
    }
  }

  const uniqueNotes = [...new Set(integrationNotes)]
  return { countryCode, options: optionsOut, integrationNotes: uniqueNotes }
}

export function summarizeOfferedDeliveryFees(
  offered: MarketplaceOfferedDelivery[],
  rules?: FreeShippingRulesConfig
): Array<{ label: string; feeHuf: number }> {
  const catalog = buildMarketplaceShippingCatalog({ rules })
  const byKey = new Map<string, MarketplaceDeliveryOptionView>(
    catalog.options.map((o) => [`${o.carrierId}:${o.kind}`, o])
  )
  const lines: Array<{ label: string; feeHuf: number }> = []
  for (const row of offered) {
    const key = `${row.carrierId}:${row.kind}`
    const opt = byKey.get(key)
    if (!opt?.active || opt.feeHuf == null) continue
    lines.push({
      label: `${opt.carrierLabel} – ${opt.kindLabel}`,
      feeHuf: opt.feeHuf,
    })
  }
  return lines
}

/** Előnézet: webshop ingyenes szállítás NEM vonatkozik a piactéri árra. */
export function marketplaceShippingPreviewNote(
  merchandiseTotalHuf: number,
  offered: MarketplaceOfferedDelivery[],
  rules?: FreeShippingRulesConfig
): {
  lines: Array<{ label: string; feeHuf: number }>
  minFeeHuf: number | null
  maxFeeHuf: number | null
  shopFreeWouldApply: boolean
} {
  const merged = rules ?? DEFAULT_FREE_SHIPPING_RULES
  const shopFreeWouldApply =
    computeShippingFeeHuf({
      channel: 'shop',
      merchandiseTotalHuf,
      countryCode: 'HU',
      rules: merged,
    }) === 0
  const lines = summarizeOfferedDeliveryFees(offered, merged)
  const fees = lines.map((l) => l.feeHuf)
  return {
    lines,
    minFeeHuf: fees.length ? Math.min(...fees) : null,
    maxFeeHuf: fees.length ? Math.max(...fees) : null,
    shopFreeWouldApply,
  }
}

export function validateMarketplaceShippingOffers(
  offered: MarketplaceOfferedDelivery[],
  rules?: FreeShippingRulesConfig
): { ok: true } | { ok: false; error: string } {
  if (!offered.length) return { ok: false, error: 'shipping_methods_required' }
  const catalog = buildMarketplaceShippingCatalog({ rules })
  const activeKeys = new Set(
    catalog.options.filter((o) => o.active).map((o) => `${o.carrierId}:${o.kind}`)
  )
  for (const row of offered) {
    const caps = MARKETPLACE_CARRIER_CAPABILITIES[row.carrierId]
    if (!caps?.includes(row.kind)) return { ok: false, error: 'shipping_method_invalid' }
    if (!activeKeys.has(`${row.carrierId}:${row.kind}`)) {
      return { ok: false, error: 'shipping_method_unavailable' }
    }
  }
  return { ok: true }
}

export function mergeMarketplaceRulesFromDb(partial: unknown): FreeShippingRulesConfig {
  return mergeFreeShippingRules(partial)
}