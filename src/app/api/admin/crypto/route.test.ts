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
    cryptoPaymentFindMany.mockImplementation(async (args: { where?: { status?: string } }) => {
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

  it('returns JSON with summary, payments, ledger and rate logs', async () => {
    const { GET } = await import('@/app/api/admin/crypto/route')
    const res = await GET(new Request('http://localhost/api/admin/crypto'))
    expect(res.status).toBe(200)
    const data = await res.json()
    expect(requireAdminPermission).toHaveBeenCalledWith('orders:read')
    expect(data.summary).toMatchObject({
      paidCount: 1,
      totalPaidHuf: 12000,
      treasuryMode: 'DO_NOT_CONVERT',
      btcEnabled: false,
      coingateConfigured: true,
    })
    expect(data.summary.byAsset.SOL).toEqual({ count: 1, totalHuf: 12000 })
    expect(data.payments).toHaveLength(1)
    expect(data.payments[0]).toMatchObject({
      orderId: 'ORD-1',
      status: 'paid',
      payAmount: '0.5',
    })
    expect(data.ledgerEntries).toHaveLength(1)
    expect(data.rateLogs).toHaveLength(1)
    expect(data.rateLogs[0].rate).toBe('24000')
  })

  it('exports ledger CSV with UTF-8 BOM and Hungarian headers', async () => {
    const { GET } = await import('@/app/api/admin/crypto/route')
    const res = await GET(new Request('http://localhost/api/admin/crypto?format=csv'))
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/csv')
    const bytes = new Uint8Array(await res.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const csv = new TextDecoder('utf-8').decode(bytes.slice(3))
    expect(csv).toContain('Rendelés ID;Eladási ár (HUF);Eszköz;Kriptó mennyiség')
    expect(csv).toContain('ORD-1')
    expect(csv).toContain('coingate_pay_amount')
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