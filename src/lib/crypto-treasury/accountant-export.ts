import {
  ACCOUNTANT_FLAG,
  TREASURY_DISCLAIMER,
  type CryptoTreasurySettings,
} from '@/lib/crypto-treasury/constants'
import { cryptoPnl, orderMargin } from '@/lib/crypto-treasury/cost-calculator'
import { encodeCsvUtf8Bom, escapeCsvField, ORDERS_CSV_SEPARATOR } from '@/lib/orders-csv'
import type { OrderCostInput, TreasuryLedgerEntry, TreasuryRateLog } from '@/lib/crypto-treasury/types'

const EXPORT_COLUMNS: { key: string; label: string }[] = [
  { key: 'fokonyviId', label: 'Főkönyvi azonosító' },
  { key: 'rendelesId', label: 'Rendelésazonosító' },
  { key: 'idopontUtc', label: 'Időpont (UTC)' },
  { key: 'eladasiArFt', label: 'Eladási ár (Ft)' },
  { key: 'kripto', label: 'Kriptovaluta' },
  { key: 'kriptoMennyiseg', label: 'Kriptómennyiség' },
  { key: 'eladasiArfolyamFt', label: 'Eladáskori árfolyam (Ft/egység)' },
  { key: 'arfolyamForras', label: 'Árfolyam forrása' },
  { key: 'txHash', label: 'Tranzakció hash' },
  { key: 'hidegtarcaAllapot', label: 'Hidegtárca-továbbítás' },
  { key: 'tovabbitasiTxHash', label: 'Továbbítási tx hash' },
  { key: 'anyagkoltsegFt', label: 'Anyagköltség (Ft)' },
  { key: 'csomagolasFt', label: 'Csomagolás (Ft)' },
  { key: 'szallitasFt', label: 'Szállítási költség (Ft)' },
  { key: 'egyebKoltsegFt', label: 'Egyéb költség (Ft)' },
  { key: 'nettoMarzsFt', label: 'Nettó árrés (Ft, rendelés szinten)' },
  { key: 'realizaltArfolyamkulonbozetFt', label: 'Realizált árfolyamkülönbözet (Ft)' },
  { key: 'nemRealizaltArfolyamkulonbozetFt', label: 'Nem realizált árfolyamkülönbözet (Ft)' },
  { key: 'afaKonyvelo', label: 'ÁFA (könyvelői ellenőrzés)' },
  { key: 'adoMinositesKonyvelo', label: 'Adóügyi minősítés (könyvelői ellenőrzés)' },
  { key: 'figyelmeztetes', label: 'Figyelmeztetés' },
]

function cell(value: string | number): string {
  return escapeCsvField(String(value), ORDERS_CSV_SEPARATOR)
}

export function buildAccountantExportRows(input: {
  ledgerEntries: TreasuryLedgerEntry[]
  rateLogs: TreasuryRateLog[]
  orderCosts?: Record<string, OrderCostInput | null>
  settings?: CryptoTreasurySettings
  since?: Date
  until?: Date
}): Record<string, string | number>[] {
  const orderCosts = input.orderCosts ?? {}
  const seenOrders = new Set<string>()
  let rows = [...input.ledgerEntries].sort((a, b) => b.ts.localeCompare(a.ts))
  if (input.since && input.until) {
    const sinceIso = input.since.toISOString()
    const untilIso = input.until.toISOString()
    rows = rows.filter((e) => e.ts >= sinceIso && e.ts < untilIso)
  }

  const out: Record<string, string | number>[] = []
  for (const e of rows) {
    let m: Record<string, unknown> | null = null
    try {
      m = orderMargin(e.orderId, input.ledgerEntries, orderCosts[e.orderId] ?? null, input.settings)
    } catch {
      m = null
    }
    const pnl = cryptoPnl(e, input.rateLogs) as Record<string, unknown>
    const first = !seenOrders.has(e.orderId)
    seenOrders.add(e.orderId)
    const warn: string[] = []
    if (pnl.megjegyzes) warn.push(String(pnl.megjegyzes))
    if (m && first && Array.isArray(m.figyelmeztetesek)) {
      warn.push(...(m.figyelmeztetesek as string[]))
    }
    const hasCosts = Boolean(m && m.koltsegMegadva)
    out.push({
      fokonyviId: e.id,
      rendelesId: e.orderId,
      idopontUtc: e.ts,
      eladasiArFt: e.salePriceHuf,
      kripto: e.asset,
      kriptoMennyiseg: e.cryptoAmount,
      eladasiArfolyamFt: e.rateHufPerUnit,
      arfolyamForras: e.rateSource,
      txHash: e.txHash ?? '',
      hidegtarcaAllapot: e.forwardStatus,
      tovabbitasiTxHash: e.forwardTxHash ?? '',
      anyagkoltsegFt: hasCosts && first ? (m!.anyagFt as number) : '',
      csomagolasFt: hasCosts && first ? (m!.csomagolasFt as number) : '',
      szallitasFt: hasCosts && first ? (m!.szallitasFt as number) : '',
      egyebKoltsegFt: hasCosts && first ? (m!.egyebFt as number) : '',
      nettoMarzsFt: hasCosts && first ? (m!.nettoMarzsFt as number) : '',
      realizaltArfolyamkulonbozetFt: pnl.realizaltKulonbozetFt as number,
      nemRealizaltArfolyamkulonbozetFt:
        pnl.nemRealizaltKulonbozetFt === null ? '' : (pnl.nemRealizaltKulonbozetFt as number),
      afaKonyvelo: ACCOUNTANT_FLAG,
      adoMinositesKonyvelo: ACCOUNTANT_FLAG,
      figyelmeztetes: warn.join(' | '),
    })
  }
  return out
}

export function buildAccountantExportJson(input: Parameters<typeof buildAccountantExportRows>[0]): Record<string, unknown> {
  const sorok = buildAccountantExportRows(input)
  return {
    cim: 'Gulumen kripto bevételi főkönyv – könyvelői export',
    generalvaUtc: new Date().toISOString(),
    figyelmeztetes: TREASURY_DISCLAIMER,
    megjegyzesOsszegzeshez:
      'A költség- és árrés oszlopok rendelésenként csak az első sorban szerepelnek (többsoros rendelésnél ne duplázd).',
    oszlopok: Object.fromEntries(EXPORT_COLUMNS.map((c) => [c.key, c.label])),
    sorok,
  }
}

export function buildAccountantExportCsv(input: Parameters<typeof buildAccountantExportRows>[0]): string {
  const rows = buildAccountantExportRows(input)
  const lines: string[] = []
  lines.push('# ' + TREASURY_DISCLAIMER.replace(/\n/g, ' '))
  lines.push('# Költség/árrés oszlopok rendelésenként csak az első sorban szerepelnek.')
  lines.push(EXPORT_COLUMNS.map((c) => c.label).join(ORDERS_CSV_SEPARATOR))
  for (const r of rows) {
    lines.push(EXPORT_COLUMNS.map((c) => cell(r[c.key] ?? '')).join(ORDERS_CSV_SEPARATOR))
  }
  return lines.join('\r\n') + '\r\n'
}

export function encodeAccountantExportCsvUtf8Bom(input: Parameters<typeof buildAccountantExportRows>[0]): Uint8Array {
  return encodeCsvUtf8Bom(buildAccountantExportCsv(input))
}