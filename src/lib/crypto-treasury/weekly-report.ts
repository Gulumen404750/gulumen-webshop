import { ACCOUNTANT_FLAG, TREASURY_DISCLAIMER, type CryptoTreasurySettings } from '@/lib/crypto-treasury/constants'
import { evaluateTreasuryAlerts } from '@/lib/crypto-treasury/alerts'
import { cryptoPnl, orderMargin } from '@/lib/crypto-treasury/cost-calculator'
import { unsweptBalance } from '@/lib/crypto-treasury/unswept'
import type { OrderCostInput, TreasuryLedgerEntry, TreasuryRateLog } from '@/lib/crypto-treasury/types'
import { formatWeekLabel, weekBoundsUtc } from '@/lib/crypto-treasury/week'

export function entriesInWindow(entries: TreasuryLedgerEntry[], since: Date, until: Date): TreasuryLedgerEntry[] {
  const sinceIso = since.toISOString()
  const untilIso = until.toISOString()
  return entries.filter((e) => e.ts >= sinceIso && e.ts < untilIso)
}

export function buildWeeklyReportData(input: {
  ledgerEntries: TreasuryLedgerEntry[]
  rateLogs: TreasuryRateLog[]
  orderCosts?: Record<string, OrderCostInput | null>
  settings?: CryptoTreasurySettings
  reference?: Date
  now?: Date
}): Record<string, unknown> {
  const now = input.now ?? new Date()
  const reference = input.reference ?? now
  const { start, end } = weekBoundsUtc(reference)
  const weekEntries = entriesInWindow(input.ledgerEntries, start, end)
  const orderCosts = input.orderCosts ?? {}
  const settings = input.settings

  const perAsset: Record<string, { db: number; mennyiseg: string; ft: number }> = {}
  const fw: Record<string, number> = {}
  const orders: string[] = []

  for (const e of weekEntries) {
    if (!perAsset[e.asset]) perAsset[e.asset] = { db: 0, mennyiseg: '0', ft: 0 }
    const p = perAsset[e.asset]
    p.db += 1
    p.ft += e.salePriceHuf
    p.mennyiseg = String(Number(p.mennyiseg) + Number(e.cryptoAmount))
    fw[e.forwardStatus] = (fw[e.forwardStatus] ?? 0) + 1
    if (!orders.includes(e.orderId)) orders.push(e.orderId)
  }

  let marginTotal = 0
  const missingCosts: string[] = []
  for (const oid of orders) {
    try {
      const m = orderMargin(oid, input.ledgerEntries, orderCosts[oid] ?? null, settings) as {
        nettoMarzsFt?: number | null
      }
      if (m.nettoMarzsFt == null) missingCosts.push(oid)
      else marginTotal += m.nettoMarzsFt
    } catch {
      missingCosts.push(oid)
    }
  }

  let realized = 0
  let unreal = 0
  let unrealMissing = 0
  for (const e of weekEntries) {
    const p = cryptoPnl(e, input.rateLogs) as {
      realizaltKulonbozetFt: number
      nemRealizaltKulonbozetFt: number | null
    }
    realized += p.realizaltKulonbozetFt
    if (p.nemRealizaltKulonbozetFt === null) unrealMissing += 1
    else unreal += p.nemRealizaltKulonbozetFt
  }

  const labels = formatWeekLabel(start, end)
  const alerts = evaluateTreasuryAlerts({
    ledgerEntries: input.ledgerEntries,
    rateLogs: input.rateLogs,
    since: start,
    until: end,
    now,
    settings,
  })

  return {
    idoszak: {
      kezdetUtc: start.toISOString(),
      vegeUtc: end.toISOString(),
      kezdetHelyi: labels.kezdetHelyi,
      vegeHelyiKizaro: labels.vegeHelyiKizaro,
    },
    eladasok: {
      tetelekSzama: weekEntries.length,
      rendelesekSzama: orders.length,
      osszesBevetelFt: weekEntries.reduce((s, e) => s + e.salePriceHuf, 0),
      kriptonkent: perAsset,
    },
    nettoMarzsFt: marginTotal,
    koltsegHianyzikRendelesek: missingCosts,
    arfolyamkulonbozet: {
      realizaltFt: realized,
      nemRealizaltFt: unreal,
      nemSzamolhatoTetelek: unrealMissing,
      minosites: ACCOUNTANT_FLAG,
    },
    hidegtarca: {
      allapotok: fw,
      atNemVitt: unsweptBalance(input.ledgerEntries, input.rateLogs),
    },
    riasztasok: alerts,
    figyelmeztetes: TREASURY_DISCLAIMER,
  }
}

export function renderWeeklyReportText(data: Record<string, unknown>): string {
  const i = data.idoszak as Record<string, string>
  const e = data.eladasok as Record<string, unknown>
  const kriptonkent = e.kriptonkent as Record<string, { db: number; mennyiseg: string; ft: number }>
  const lines = [
    `# Heti kripto riport (${i.kezdetHelyi} – ${i.vegeHelyiKizaro}, kizárólag)`,
    '',
    `- Eladások: ${e.tetelekSzama} tétel / ${e.rendelesekSzama} rendelés, összes bevétel: ${e.osszesBevetelFt} Ft`,
  ]
  for (const [a, v] of Object.entries(kriptonkent)) {
    lines.push(`  - ${a}: ${v.db} db, ${v.mennyiseg} ${a}, ${v.ft} Ft`)
  }
  lines.push(`- Nettó árrés (megadott költségekkel): ${data.nettoMarzsFt} Ft`)
  const missing = data.koltsegHianyzikRendelesek as string[]
  if (missing.length) lines.push(`  - Költségadat hiányzik: ${missing.join(', ')}`)
  const k = data.arfolyamkulonbozet as Record<string, unknown>
  lines.push(
    `- Árfolyamkülönbözet: realizált ${k.realizaltFt} Ft, nem realizált ${k.nemRealizaltFt} Ft (${ACCOUNTANT_FLAG})`
  )
  if ((k.nemSzamolhatoTetelek as number) > 0) {
    lines.push(`  - ${k.nemSzamolhatoTetelek} tételnél nincs aktuális árfolyam, nem számolható.`)
  }
  const h = data.hidegtarca as Record<string, unknown>
  const allapotok = h.allapotok as Record<string, number>
  lines.push(
    '- Hidegtárca-továbbítás: ' +
      (Object.keys(allapotok).length
        ? Object.entries(allapotok)
            .map(([s, n]) => `${s}: ${n}`)
            .join(', ')
        : 'nincs tétel')
  )
  const u = h.atNemVitt as Record<string, unknown>
  lines.push(`- Át nem vitt egyenleg: ${u.tetelek} tétel, ≈ ${u.ertekFt} Ft`)
  lines.push('', '## Riasztások')
  const alerts = data.riasztasok as { severity: string; message: string }[]
  if (alerts.length === 0) lines.push('- Nincs aktív riasztás.')
  else for (const a of alerts) lines.push(`- [${a.severity}] ${a.message}`)
  lines.push('', String(data.figyelmeztetes))
  return lines.join('\n')
}