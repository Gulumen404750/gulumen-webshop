import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextResponse } from 'next/server'

const requireAdminPermission = vi.fn()
const isDbConfigured = vi.fn()
const cryptoPaymentFindMany = vi.fn()
const cryptoLedgerEntryFindMany = vi.fn()
const cryptoRateLogFindMany = vi.fn()

vi.mock('@/lib/admin-auth', () => ({
  requireAdminPermission: (...args: unknown[]) => requireAdminPermission(...args),
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => isDbConfigured(),
  prisma: {
    cryptoPayment: { findMany: (...args: unknown[]) => cryptoPaymentFindMany(...args) },
    cryptoLedgerEntry: { findMany: (...args: unknown[]) => cryptoLedgerEntryFindMany(...args) },
    cryptoRateLog: { findMany: (...args: unknown[]) => cryptoRateLogFindMany(...args) },
  },
}))

vi.mock('@/lib/coingate/config', () => ({
  isCoingateBtcEnabled: () => false,
  isCoingateConfigured: () => true,
}))

describe('GET /api/admin/crypto', () => {
  const samplePayment = {
    id: 'cp1',
    orderId: 'ORD-1',
    status: 'paid',
    payCurrency: 'SOL',
    payAmount: { toString: () => '0.5' },
    receiveCurrency: 'DO_NOT_CONVERT',
    priceAmountHuf: 12000,
    txHash: 'abc123',
    createdAt: new Date('2026-12-01T10:00:00.000Z'),
    updatedAt: new Date('2026-12-01T10:05:00.000Z'),
  }

  const sampleLedger = {
    id: 1,
    orderId: 'ORD-1',
    salePriceHuf: 12000,
    asset: 'SOL',
    cryptoAmount: { toString: () => '0.5' },
    rateHufPerUnit: { toString: () => '24000' },
    rateSource: 'coingate_pay_amount',
    txHash: 'abc123',
    forwardStatus: 'nincs_tovabbitva',
    forwardTxHash: null,
    ts: new Date('2026-12-01T10:05:00.000Z'),
    note: null,
  }

  const sampleRate = {
    id: 'rl1',
    asset: 'SOL',
    fiatCurrency: 'HUF',
    rate: { toString: () => '24000' },
    source: 'coingate_pay_amount',
    orderId: 'ORD-1',
    capturedAt: new Date('2026-12-01T10:05:00.000Z'),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    requireAdminPermission.mockResolvedValue({
      ok: true,
      actor: { id: 'admin', username: 'admin', role: 'owner', bootstrap: true },
    })
    isDbConfigured.mockReturnValue(true)
    cryptoPaymentFindMany.mockImplementation(async (args: { where?: { status?: string }; take?: number }) => {
      if (args?.where?.status === 'paid') {
        return [
          {
            status: 'paid',
            priceAmountHuf: 12000,
            payCurrency: 'SOL',
            receiveCurrency: 'DO_NOT_CONVERT',
          },
        ]
      }
      return [samplePayment]
    })
    cryptoLedgerEntryFindMany.mockResolvedValue([sampleLedger])
    cryptoRateLogFindMany.mockResolvedValue([sampleRate])
  })

  it('returns JSON with treasury weekly report and disclaimer', async () => {
    const { GET } = await import('@/app/api/admin/crypto/route')
    const res = await GET(new Request('http://localhost/api/admin/crypto'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(requireAdminPermission).toHaveBeenCalledWith('orders:read')
    expect(data.disclaimer).toContain('KÖNYVELŐI ELLENŐRZÉS SZÜKSÉGES')
    expect(data.treasury.weeklyReport).toBeDefined()
    expect(data.treasury.weeklyReportText).toContain('Heti kripto riport')
    expect(data.treasury.settings.filamentFtKg).toBe('2150')
    expect(data.summary.paidCount).toBe(1)
    expect(data.ledgerEntries).toHaveLength(1)
  })

  it('exports accountant CSV with UTF-8 BOM and tax placeholder columns', async () => {
    const { GET } = await import('@/app/api/admin/crypto/route')
    const res = await GET(new Request('http://localhost/api/admin/crypto?format=csv'))
    expect(res.status).toBe(200)
    const bytes = new Uint8Array(await res.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const csv = new TextDecoder('utf-8').decode(bytes.slice(3))
    expect(csv).toContain('ÁFA (könyvelői ellenőrzés)')
    expect(csv).toContain('KÖNYVELŐI ELLENŐRZÉS SZÜKSÉGES')
    expect(csv).toContain('ORD-1')
  })

  it('exports accountant JSON attachment', async () => {
    const { GET } = await import('@/app/api/admin/crypto/route')
    const res = await GET(new Request('http://localhost/api/admin/crypto?format=json'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toContain('.json')
    const data = await res.json()
    expect(data.sorok).toHaveLength(1)
    expect(data.sorok[0].afaKonyvelo).toBe('KÖNYVELŐI ELLENŐRZÉS SZÜKSÉGES')
  })

  it('rejects unauthenticated requests', async () => {
    requireAdminPermission.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    })
    const { GET } = await import('@/app/api/admin/crypto/route')
    const res = await GET(new Request('http://localhost/api/admin/crypto'))
    expect(res.status).toBe(401)
  })
})