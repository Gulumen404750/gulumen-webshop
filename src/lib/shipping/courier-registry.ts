import { SHIPPING_CARRIER_IDS, type ShippingCarrierId } from '@/lib/shipping/carriers'
import type { CourierProvider, CourierProviderConfig, CourierMode } from '@/lib/shipping/courier-provider'
import { createSimulatedCourier } from '@/lib/shipping/providers/simulated-courier'
import { readEnv } from '@/lib/bootstrap-auth-env'

function modeForCarrier(id: ShippingCarrierId): CourierMode {
  const raw = readEnv(`SHIPPING_${id.toUpperCase()}_MODE`)?.toLowerCase()
  if (raw === 'live') return 'live'
  if (raw === 'sandbox') return 'sandbox'
  return 'disabled'
}

export function getCourierProviderConfigs(): CourierProviderConfig[] {
  return SHIPPING_CARRIER_IDS.map((carrierId) => ({
    carrierId,
    mode: modeForCarrier(carrierId),
    apiKeyEnv: `SHIPPING_${carrierId.toUpperCase()}_API_KEY`,
    clientIdEnv: `SHIPPING_${carrierId.toUpperCase()}_CLIENT_ID`,
  }))
}

/** Béta: minden szolgáltató szimulált adapter – API dokumentációhoz kész interfész. */
export function getCourierProvider(id: ShippingCarrierId): CourierProvider {
  const mode = modeForCarrier(id)
  if (mode === 'live') {
    throw new Error(`courier_live_not_enabled:${id}`)
  }
  return createSimulatedCourier(id)
}

export function isRealCourierDispatchAllowed(): boolean {
  return SHIPPING_CARRIER_IDS.some((id) => modeForCarrier(id) === 'live')
}