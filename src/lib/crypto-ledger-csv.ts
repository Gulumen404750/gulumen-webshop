import {
  encodeCsvUtf8Bom,
  escapeCsvField,
  formatOrdersCsvDateTime,
  ORDERS_CSV_SEPARATOR,
} from '@/lib/orders-csv'

export type CryptoLedgerCsvRow = {
  orderId: string
  salePriceHuf: number
  asset: string
  cryptoAmount: string
  rateHufPerUnit: string
  rateSource: string
  txHash: string | null
  forwardStatus: string
  forwardTxHash: string | null
  ts: Date
  note: string | null
}

const HEADERS = [
  'Rendelés ID',
  'Eladási ár (HUF)',
  'Eszköz',
  'Kriptó mennyiség',
  'Árfolyam (HUF/egység)',
  'Árfolyam forrása',
  'Tranzakció hash',
  'Továbbítás státusza',
  'Továbbítás TX hash',
  'Időbélyeg',
  'Megjegyzés',
] as const

function cell(value: string | number): string {
  return escapeCsvField(String(value), ORDERS_CSV_SEPARATOR)
}

export function buildCryptoLedgerCsv(rows: CryptoLedgerCsvRow[]): string {
  const lines = [HEADERS.join(ORDERS_CSV_SEPARATOR)]
  for (const row of rows) {
    lines.push(
      [
        cell(row.orderId),
        cell(row.salePriceHuf),
        cell(row.asset),
        cell(row.cryptoAmount),
        cell(row.rateHufPerUnit),
        cell(row.rateSource),
        cell(row.txHash ?? ''),
        cell(row.forwardStatus),
        cell(row.forwardTxHash ?? ''),
        cell(formatOrdersCsvDateTime(row.ts)),
        cell(row.note ?? ''),
      ].join(ORDERS_CSV_SEPARATOR)
    )
  }
  return lines.join('\r\n') + '\r\n'
}

export function encodeCryptoLedgerCsvUtf8Bom(rows: CryptoLedgerCsvRow[]): Uint8Array {
  return encodeCsvUtf8Bom(buildCryptoLedgerCsv(rows))
}