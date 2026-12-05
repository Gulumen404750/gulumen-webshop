import { describe, expect, it } from 'vitest'
import { cryptoPnl, orderMargin } from '@/lib/crypto-treasury/cost-calculator'
import type { OrderCostInput, TreasuryLedgerEntry, TreasuryRateLog } from '@/lib/crypto-treasury/types'

const ledger: TreasuryLedgerEntry[] = [
  {
    id: 1,
    orderId: 'ORD-1',
    salePriceHuf: 25000,
    asset: 'SOL',
    cryptoAmount: '0.5',
    rateHufPerUnit: '50000',
    rateSource: 'coingate',
    txHash: 'tx1',
    forwardStatus: 'nincs_tovabbitva',
    forwardTxHash: null,
    ts: '2026-12-01T10:00:00.000Z',
    note: null,
  },
]

const rates: TreasuryRateLog[] = [
  {
    id: 'r1',
    asset: 'SOL',
    fiatCurrency: 'HUF',
    rate: '52000',
    source: 'manual',
    orderId: 'ORD-1',
    capturedAt: '2026-12-02T10:00:00.000Z',
  },
]

describe('orderMargin', () => {
  it('figyelmeztet PETG alapértékre és számol nettó árrést', () => {
    const costs: OrderCostInput = {
      filamentG: '200',
      packages: 1,
      shippingCostHuf: '1200',
      extraCostHuf: '0',
      filamentHufPerKg: null,
    }
    const m = orderMargin('ORD-1', ledger, costs) as Record<string, unknown>
    expect(m.koltsegMegadva).toBe(true)
    expect(m.nettoMarzsFt).toBe(25000 - (200 / 1000) * 2150 - 350 - 1200)
    expect(m.afaEsAdoteher).toMatchObject({ minosites: 'KÖNYVELŐI ELLENŐRZÉS SZÜKSÉGES' })
    expect((m.figyelmeztetesek as string[]).some((w) => w.includes('1800–2500'))).toBe(true)
  })

  it('jelzi ha 30 000 Ft alatti rendelésnél a vevő fizeti a szállítást', () => {
    const small: TreasuryLedgerEntry[] = [{ ...ledger[0], salePriceHuf: 15000 }]
    const m = orderMargin('ORD-1', small, {
      filamentG: '100',
      packages: 1,
      shippingCostHuf: '0',
      extraCostHuf: '0',
      filamentHufPerKg: '2150',
    }) as Record<string, unknown>
    expect(m.szallitastAVevoFizeti).toBe(true)
    expect((m.figyelmeztetesek as string[]).some((w) => w.includes('30'))).toBe(true)
  })
})

describe('cryptoPnl', () => {
  it('nem realizált különbözetet számol legutóbbi árfolyamból', () => {
    const p = cryptoPnl(ledger[0], rates) as Record<string, unknown>
    expect(p.realizaltKulonbozetFt).toBe(0)
    expect(p.nemRealizaltKulonbozetFt).toBe(Math.round(0.5 * (52000 - 50000)))
    expect(p.minosites).toBe('KÖNYVELŐI ELLENŐRZÉS SZÜKSÉGES')
  })

  it('realizált különbözet konverzióból', () => {
    const p = cryptoPnl(ledger[0], rates, [
      { cryptoAmount: '0.2', rateHufPerUnit: '51000', kind: 'konvertalas' },
    ]) as Record<string, unknown>
    expect(p.realizaltKulonbozetFt).toBe(Math.round(0.2 * (51000 - 50000)))
    expect(p.maradekMennyiseg).toBe('0.3')
  })
})