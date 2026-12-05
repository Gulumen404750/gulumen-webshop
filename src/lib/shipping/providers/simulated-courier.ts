import type { CourierProvider, ParcelLocker, ShippingLabelResult, TrackingSnapshot } from '@/lib/shipping/courier-provider'
import type { ShippingCarrierId } from '@/lib/shipping/carriers'
import { SHIPPING_CARRIER_LABELS } from '@/lib/shipping/carriers'

export function createSimulatedCourier(id: ShippingCarrierId): CourierProvider {
  const label = SHIPPING_CARRIER_LABELS[id]
  return {
    id,
    async listParcelLockers(query: { countryCode: string; postalCode?: string }): Promise<ParcelLocker[]> {
      const cc = query.countryCode.toUpperCase()
      return [
        {
          id: `${id}-demo-1`,
          name: `${label} – demo automata`,
          address: 'Demó utca 1.',
          city: cc === 'HU' ? 'Budapest' : 'Demo',
          postalCode: query.postalCode ?? (cc === 'HU' ? '1051' : '00000'),
          countryCode: cc,
        },
      ]
    },
    async quoteShipping(input) {
      const base = 1490 + Math.round(input.weightKg * 120)
      return { feeHuf: base, currency: 'HUF' }
    },
    async createLabel(input): Promise<ShippingLabelResult> {
      const trackingNumber = `SIM-${id.toUpperCase()}-${input.orderRef.slice(0, 8)}`
      return {
        simulated: true,
        trackingNumber,
        labelUrl: undefined,
        dropOffCode: input.simulated ? `DROP-${trackingNumber}` : undefined,
      }
    },
    async track(trackingNumber: string): Promise<TrackingSnapshot> {
      return {
        status: 'in_transit',
        statusLabel: `${label} (szimulált) – szállítás alatt`,
        updatedAt: new Date().toISOString(),
      }
    },
  }
}