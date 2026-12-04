import { Prisma } from '@prisma/client'
import {
  CRYPTO_ASSETS,
  DEFAULT_CRYPTO_TREASURY_SETTINGS,
  type CryptoTreasurySettings,
} from '@/lib/crypto-treasury/constants'
import { dec, parseNonNegDec } from '@/lib/crypto-treasury/decimal'
import type { TreasuryLedgerEntry, TreasuryRateLog } from '@/lib/crypto-treasury/types'
import { ratesInWindow, swingPercentMinMax } from '@/lib/crypto-treasury/rates'
import { unsweptBalance } from '@/lib/crypto-treasury/unswept'

export type TreasuryAlert = {
  kind: string
  severity: string
  message: string
  detail: Record<string, unknown>
}

export function evaluateTreasuryAlerts(input: {
  ledgerEntries: TreasuryLedgerEntry[]
  rateLogs: TreasuryRateLog[]
  since: Date
  until: Date
  now: Date
  settings?: CryptoTreasurySettings
}): TreasuryAlert[] {
  const settings = input.settings ?? DEFAULT_CRYPTO_TREASURY_SETTINGS
  const alerts: TreasuryAlert[] = []

  const thrSwing = settings.riasztasArfolyamIngadozasSzazalek
  if (thrSwing) {
    const thr = parseNonNegDec(thrSwing, 'árfolyam-ingadozás küszöb')
    for (const asset of CRYPTO_ASSETS) {
      const rows = ratesInWindow(input.rateLogs, asset, 'HUF', input.since, input.until)
      const swing = swingPercentMinMax(rows.map((r) => r.rate))
      if (!swing) continue
      if (dec(swing.swingPct).gt(thr)) {
        alerts.push({
          kind: 'arfolyam_ingadozas',
          severity: 'figyelmeztetes',
          message: `${asset}/HUF árfolyam-ingadozás a héten: ${swing.swingPct}% (küszöb: ${thr.toFixed()}%), min ${swing.min} – max ${swing.max} Ft.`,
          detail: { asset, ingadozasSzazalek: swing.swingPct, min: swing.min, max: swing.max },
        })
      }
    }
  }

  const u = unsweptBalance(input.ledgerEntries, input.rateLogs)

  const thrVal = settings.riasztasNemSweepeltErtekFt
  if (thrVal) {
    const t = parseNonNegDec(thrVal, 'át nem vitt egyenleg küszöb')
    if (dec(u.ertekFt as number).gt(t)) {
      alerts.push({
        kind: 'nem_sweepelt_ertek',
        severity: 'figyelmeztetes',
        message: `A hidegtárcába át nem vitt egyenleg értéke ≈ ${u.ertekFt} Ft (küszöb: ${t.toFixed()} Ft).`,
        detail: { ertekFt: u.ertekFt },
      })
    }
  }

  const thrAge = settings.riasztasNemSweepeltKorOra
  if (thrAge && u.legregebbiTs) {
    const ageH = (input.now.getTime() - new Date(u.legregebbiTs as string).getTime()) / 3_600_000
    const t = parseNonNegDec(thrAge, 'át nem vitt kor küszöb')
    if (dec(String(ageH)).gt(t)) {
      alerts.push({
        kind: 'nem_sweepelt_kor',
        severity: 'figyelmeztetes',
        message: `A legrégebbi át nem vitt tétel ${Math.floor(ageH)} órás (küszöb: ${t.toFixed()} óra).`,
        detail: { korOra: Math.floor(ageH) },
      })
    }
  }

  const missing = u.hianyzoArfolyam as string[]
  if (missing.length > 0 && (u.tetelek as number) > 0) {
    alerts.push({
      kind: 'hianyzo_arfolyam',
      severity: 'info',
      message:
        'Az át nem vitt egyenleg értéke hiányos: nincs naplózott árfolyam ehhez: ' + missing.join(', ') + '.',
      detail: { eszkozok: missing },
    })
  }

  const thrStale = settings.riasztasElavultArfolyamOra
  if (thrStale) {
    const t = parseNonNegDec(thrStale, 'elavult árfolyam küszöb')
    const latest = [...input.rateLogs].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0]
    if (!latest) {
      alerts.push({
        kind: 'elavult_arfolyam',
        severity: 'figyelmeztetes',
        message: 'Még nem készült naplózott árfolyam-pillanatkép (CryptoRateLog üres).',
        detail: {},
      })
    } else {
      const ageH = (input.now.getTime() - new Date(latest.capturedAt).getTime()) / 3_600_000
      if (dec(String(ageH)).gt(t)) {
        alerts.push({
          kind: 'elavult_arfolyam',
          severity: 'figyelmeztetes',
          message: `A legutóbbi naplózott árfolyam ${Math.floor(ageH)} órás (küszöb: ${t.toFixed()} óra).`,
          detail: { korOra: Math.floor(ageH) },
        })
      }
    }
  }

  return alerts
}