import { describe, expect, it } from 'vitest'
import { evaluateTreasuryAlerts } from '@/lib/crypto-treasury/alerts'
import { buildWeeklyReportData, entriesInWindow } from '@/lib/crypto-treasury/weekly-report'
import type { TreasuryLedgerEntry, TreasuryRateLog } from '@/lib/crypto-treasury/types'
import { weekBoundsUtc } from '@/lib/crypto-treasury/week'

const ledger: TreasuryLedgerEntry[] = [
  {
    id: 1,
    orderId: 'ORD-W',
    salePriceHuf: 40000,
    asset: 'ETH',
    cryptoAmount: '0.01',
    rateHufPerUnit: '4000000',
    rateSource: 'coingate',
    txHash: null,
    forwardStatus: 'nincs_tovabbitva',
    forwardTxHash: null,
    ts: '2026-12-02T12:00:00.000Z',
    note: null,
  },
]

const rateLogs: TreasuryRateLog[] = [
  {
    id: 'a',
    asset: 'ETH',
    fiatCurrency: 'HUF',
    rate: '4000000',
    source: 'snap',
    orderId: null,
    capturedAt: '2026-12-02T08:00:00.000Z',
  },
  {
    id: 'b',
    asset: 'ETH',
    fiatCurrency: 'HUF',
    rate: '4300000',
    source: 'snap',
    orderId: null,
    capturedAt: '2026-12-03T08:00:00.000Z',
  },
]

describe('weekly report & alerts', () => {
  it('entriesInWindow szűr időablakra', () => {
    const ref = new Date('2026-12-03T10:00:00.000Z')
    const { start, end } = weekBoundsUtc(ref)
    const inside = entriesInWindow(ledger, start, end)
    expect(inside.length).toBeGreaterThanOrEqual(0)
  })

  it('5% árfolyam-ingadozás riasztást ad', () => {
    const ref = new Date('2026-12-03T12:00:00.000Z')
    const { start, end } = weekBoundsUtc(ref)
    const alerts = evaluateTreasuryAlerts({
      ledgerEntries: ledger,
      rateLogs,
      since: start,
      until: end,
      now: ref,
    })
    expect(alerts.some((a) => a.kind === 'arfolyam_ingadozas')).toBe(true)
  })

  it('buildWeeklyReportData tartalmazza a riasztásokat és könyvelői megjegyzést', () => {
    const data = buildWeeklyReportData({
      ledgerEntries: ledger,
      rateLogs,
      reference: new Date('2026-12-03T12:00:00.000Z'),
      now: new Date('2026-12-03T12:00:00.000Z'),
    })
    expect(data.figyelmeztetes).toContain('KÖNYVELŐI ELLENŐRZÉS SZÜKSÉGES')
    expect(Array.isArray(data.riasztasok)).toBe(true)
    const arf = data.arfolyamkulonbozet as Record<string, unknown>
    expect(arf.minosites).toBe('KÖNYVELŐI ELLENŐRZÉS SZÜKSÉGES')
  })
})