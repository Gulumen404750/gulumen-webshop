import { NextResponse } from 'next/server'
import { getFreeShippingRulesFromDb } from '@/lib/shipping/free-shipping-settings-db'
import { resolveFreeShippingThresholdHuf } from '@/lib/shipping/free-shipping-rules'
import { getCourierProviderConfigs } from '@/lib/shipping/courier-registry'
import { SHIPPING_CARRIER_LABELS } from '@/lib/shipping/carriers'

export const dynamic = 'force-dynamic'

/** Publikus shop szállítási előnézet – ingyenes küszöb, futár lista (BÉTA: szimulált). */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const country = (url.searchParams.get('country') ?? 'HU').toUpperCase()
  const carrier = url.searchParams.get('carrier') ?? undefined
  const rules = await getFreeShippingRulesFromDb()

  const threshold = resolveFreeShippingThresholdHuf({
    channel: 'shop',
    merchandiseTotalHuf: 0,
    countryCode: country,
    carrierId: carrier as never,
    rules,
  })

  const couriers = getCourierProviderConfigs().map((c) => ({
    id: c.carrierId,
    label: SHIPPING_CARRIER_LABELS[c.carrierId],
    mode: c.mode,
  }))

  return NextResponse.json({
    channel: 'shop',
    countryCode: country,
    freeShippingThresholdHuf: threshold,
    carriers: couriers,
    simulatedDispatchOnly: true,
  })
}