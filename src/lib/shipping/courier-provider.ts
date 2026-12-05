import type { ShippingCarrierId } from '@/lib/shipping/carriers'

/** Szimulált / sandbox – valódi label csak LIVE env + szerződés mellett. */
export type CourierMode = 'disabled' | 'sandbox' | 'live'

export type CourierProviderConfig = {
  carrierId: ShippingCarrierId
  mode: CourierMode
  apiBaseUrl?: string
  /** Szerveroldali env kulcs neve – soha ne logold a titkot. */
  apiKeyEnv?: string
  clientIdEnv?: string
}

export type ParcelLocker = {
  id: string
  name: string
  address: string
  city: string
  postalCode: string
  countryCode: string
  lat?: number
  lng?: number
}

export type ShippingLabelResult = {
  simulated: boolean
  trackingNumber: string
  labelUrl?: string
  dropOffCode?: string
}

export type TrackingSnapshot = {
  status: string
  statusLabel: string
  updatedAt: string
}

export interface CourierProvider {
  readonly id: ShippingCarrierId
  listParcelLockers(query: { countryCode: string; postalCode?: string }): Promise<ParcelLocker[]>
  quoteShipping(input: {
    countryCode: string
    weightKg: number
    parcelSize?: string
  }): Promise<{ feeHuf: number; currency: string }>
  createLabel(input: {
    simulated: boolean
    orderRef: string
  }): Promise<ShippingLabelResult>
  track(trackingNumber: string): Promise<TrackingSnapshot>
}