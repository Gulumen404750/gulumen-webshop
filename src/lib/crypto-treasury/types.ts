export type TreasuryLedgerEntry = {
  id: number
  orderId: string
  salePriceHuf: number
  asset: string
  cryptoAmount: string
  rateHufPerUnit: string
  rateSource: string
  txHash: string | null
  forwardStatus: string
  forwardTxHash: string | null
  ts: string
  note: string | null
}

export type TreasuryRateLog = {
  id: string
  asset: string
  fiatCurrency: string
  rate: string
  source: string
  orderId: string | null
  capturedAt: string
}

export type OrderCostInput = {
  filamentG: string
  packages: number
  shippingCostHuf: string | null
  extraCostHuf: string
  /** Ha null, a beállított PETG alapérték (2150 Ft/kg) kerül használatra. */
  filamentHufPerKg: string | null
}

export type LedgerConversionInput = {
  cryptoAmount: string
  rateHufPerUnit: string
  kind: string
}