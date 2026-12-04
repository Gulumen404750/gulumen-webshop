import { Prisma } from '@prisma/client'
import {
  ACCOUNTANT_FLAG,
  DEFAULT_CRYPTO_TREASURY_SETTINGS,
  type CryptoTreasurySettings,
} from '@/lib/crypto-treasury/constants'
import { dec, decStr, hufInt, parseNonNegDec } from '@/lib/crypto-treasury/decimal'
import type {
  LedgerConversionInput,
  OrderCostInput,
  TreasuryLedgerEntry,
  TreasuryRateLog,
} from '@/lib/crypto-treasury/types'
import { latestRate } from '@/lib/crypto-treasury/rates'

const FILAMENT_RANGE_NOTE =
  'A PETG 2150 Ft/kg alapérték a megadott 1800–2500 Ft/kg sáv közepe, nem tényleges beszerzési ár – írd át a valós árra.'

export function orderMargin(
  orderId: string,
  ledgerEntries: TreasuryLedgerEntry[],
  costs: OrderCostInput | null,
  settings: CryptoTreasurySettings = DEFAULT_CRYPTO_TREASURY_SETTINGS
): Record<string, unknown> {
  const entries = ledgerEntries.filter((e) => e.orderId === orderId)
  if (entries.length === 0) {
    throw new Error(`Nincs főkönyvi tétel a(z) ${orderId} rendeléshez.`)
  }
  const revenue = entries.reduce((sum, e) => sum + e.salePriceHuf, 0)
  const limit = parseNonNegDec(settings.ingyenesSzallitasHatarFt, 'ingyenes szállítás határa')
  const packUnit = parseNonNegDec(settings.csomagolasFtCsomag, 'csomagolás')
  const filDefault = parseNonNegDec(settings.filamentFtKg, 'filament Ft/kg')
  const buyerPays = dec(revenue).lt(limit)
  const warnings: string[] = []

  if (!costs) {
    warnings.push('Nincs költségadat megadva ehhez a rendeléshez – a nettó árrés nem számolható.')
    return {
      orderId,
      bevetelFt: revenue,
      szallitastAVevoFizeti: buyerPays,
      koltsegMegadva: false,
      figyelmeztetesek: warnings,
      afaEsAdoteher: { afa: null, adoalapEsAdo: null, minosites: ACCOUNTANT_FLAG },
    }
  }

  const g = parseNonNegDec(costs.filamentG, 'filament (gramm)')
  if (costs.packages < 0) throw new Error('A csomagok száma nem lehet negatív.')
  const extra = parseNonNegDec(costs.extraCostHuf, 'egyéb költség')
  const kgPrice = costs.filamentHufPerKg
    ? parseNonNegDec(costs.filamentHufPerKg, 'filament Ft/kg')
    : filDefault
  if (!costs.filamentHufPerKg) {
    warnings.push(FILAMENT_RANGE_NOTE)
  }

  const material = g.div(1000).mul(kgPrice)
  const packaging = dec(costs.packages).mul(packUnit)
  let ship = new Prisma.Decimal(0)
  if (costs.shippingCostHuf === null || costs.shippingCostHuf.trim() === '') {
    warnings.push(
      'A tényleges szállítási költség nincs megadva (0 Ft-tal számolva) – az árrés felülbecsült lehet.'
    )
  } else {
    ship = parseNonNegDec(costs.shippingCostHuf, 'szállítási költség')
  }
  const total = material.plus(packaging).plus(ship).plus(extra)
  const margin = dec(revenue).minus(total)
  const marginPct = dec(revenue).gt(0)
    ? margin.div(revenue).mul(100).toDecimalPlaces(2)
    : new Prisma.Decimal(0)

  if (buyerPays) {
    warnings.push(
      `A rendelés ${hufInt(limit)} Ft alatti: a szállítást a vevő fizeti. Az árrés számításnál a bevétel a vevő által ` +
        'fizetett teljes összeg; ellenőrizd, hogy az eladási ár tartalmazza-e a szállítási díjat.'
    )
  }

  return {
    orderId,
    bevetelFt: revenue,
    szallitastAVevoFizeti: buyerPays,
    koltsegMegadva: true,
    anyagFt: hufInt(material),
    csomagolasFt: hufInt(packaging),
    szallitasFt: hufInt(ship),
    egyebFt: hufInt(extra),
    osszesKoltsegFt: hufInt(total),
    nettoMarzsFt: hufInt(margin),
    marzsSzazalek: marginPct.toFixed(),
    filamentFtKgHasznalt: decStr(kgPrice),
    figyelmeztetesek: warnings,
    afaEsAdoteher: { afa: null, adoalapEsAdo: null, minosites: ACCOUNTANT_FLAG },
  }
}

const NON_PNL_KIND = 'hidegtarca_atvitel_nem_ertekesites'

export function cryptoPnl(
  entry: TreasuryLedgerEntry,
  rateLogs: TreasuryRateLog[],
  conversions: LedgerConversionInput[] = []
): Record<string, unknown> {
  const saleRate = dec(entry.rateHufPerUnit)
  const amount = dec(entry.cryptoAmount)
  let realized = new Prisma.Decimal(0)
  let sold = new Prisma.Decimal(0)
  for (const c of conversions) {
    if (c.kind === NON_PNL_KIND) continue
    const a = dec(c.cryptoAmount)
    const rate = dec(c.rateHufPerUnit)
    realized = realized.plus(a.mul(rate.minus(saleRate)))
    sold = sold.plus(a)
  }
  const remaining = amount.minus(sold)
  const lr = latestRate(rateLogs, entry.asset, 'HUF')
  let unrealOut: number | null = null
  let lrInfo: Record<string, string> | null = null
  let megjegyzes: string | null = null

  if (remaining.gt(0) && lr) {
    unrealOut = hufInt(remaining.mul(dec(lr.price).minus(saleRate)))
    lrInfo = { price: lr.price, ts: lr.ts, source: lr.source }
  } else if (remaining.gt(0) && !lr) {
    megjegyzes = 'Nincs naplózott aktuális árfolyam – a nem realizált különbözet nem számolható.'
    lrInfo = null
    unrealOut = null
  } else if (remaining.eq(0)) {
    unrealOut = 0
  }

  return {
    entryId: entry.id,
    orderId: entry.orderId,
    asset: entry.asset,
    eladasiArfolyam: entry.rateHufPerUnit,
    konvertaltMennyiseg: decStr(sold),
    maradekMennyiseg: decStr(remaining),
    realizaltKulonbozetFt: hufInt(realized),
    nemRealizaltKulonbozetFt: unrealOut,
    nemRealizaltArfolyam: lrInfo,
    megjegyzes,
    minosites: ACCOUNTANT_FLAG,
  }
}