import type { TreasuryLedgerEntry, TreasuryRateLog } from '@/lib/crypto-treasury/types'

type DbLedger = {
  id: number
  orderId: string
  salePriceHuf: number
  asset: string
  cryptoAmount: { toString(): string }
  rateHufPerUnit: { toString(): string }
  rateSource: string
  txHash: string | null
  forwardStatus: string
  forwardTxHash: string | null
  ts: Date
  note: string | null
}

type DbRate = {
  id: string
  asset: string
  fiatCurrency: string
  rate: { toString(): string }
  source: string
  orderId: string | null
  capturedAt: Date
}

export function mapLedgerRow(e: DbLedger): TreasuryLedgerEntry {
  return {
    id: e.id,
    orderId: e.orderId,
    salePriceHuf: e.salePriceHuf,
    asset: e.asset,
    cryptoAmount: e.cryptoAmount.toString(),
    rateHufPerUnit: e.rateHufPerUnit.toString(),
    rateSource: e.rateSource,
    txHash: e.txHash,
    forwardStatus: e.forwardStatus,
    forwardTxHash: e.forwardTxHash,
    ts: e.ts.toISOString(),
    note: e.note,
  }
}

export function mapRateRow(r: DbRate): TreasuryRateLog {
  return {
    id: r.id,
    asset: r.asset,
    fiatCurrency: r.fiatCurrency,
    rate: r.rate.toString(),
    source: r.source,
    orderId: r.orderId,
    capturedAt: r.capturedAt.toISOString(),
  }
}