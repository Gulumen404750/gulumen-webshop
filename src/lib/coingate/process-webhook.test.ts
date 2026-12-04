import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Prisma } from '@prisma/client'
import { generateCallbackToken } from '@/lib/coingate/callback-token'

const mockPrisma = vi.hoisted(() => ({
  cryptoPayment: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  cryptoLedgerEntry: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  cryptoRateLog: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({
  isDbConfigured: () => true,
  prisma: mockPrisma,
}))

vi.mock('@/lib/coingate/client', () => ({
  coingateFetchOrder: vi.fn(async () => ({ id: 42, status: 'paid', pay_amount: '0.25' })),
}))

vi.mock('@/lib/orders', () => ({
  getOrderById: vi.fn(async () => ({ id: 'ORD-1', status: 'payment_pending', customerEmail: 'a@b.hu' })),
  setOrderPaid: vi.fn(async () => ({ order: { id: 'ORD-1', status: 'paid' }, latePayment: false })),
}))

vi.mock('@/lib/reservations', () => ({ markReservationsPaidByOrderId: vi.fn() }))
vi.mock('@/lib/checkout-rewards', () => ({ finalizeOrderRewards: vi.fn() }))
vi.mock('@/lib/cart-snapshot', () => ({ clearUserCartSnapshot: vi.fn() }))
vi.mock('@/lib/order-email', () => ({ maybeSendOrderGroupConfirmationEmail: vi.fn() }))
vi.mock('@/lib/production-dispatch', () => ({ dispatchProductionJobForPaidOrder: vi.fn() }))
vi.mock('@/lib/print-queue/enqueue', () => ({ enqueueOrderForPrintingSafe: vi.fn() }))

import { processCoingateWebhook } from '@/lib/coingate/process-webhook'

describe('processCoingateWebhook', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: typeof mockPrisma) => unknown) =>
      fn(mockPrisma)
    )
    mockPrisma.cryptoLedgerEntry.findUnique.mockResolvedValue(null)
    mockPrisma.cryptoLedgerEntry.create.mockResolvedValue({ id: 1 })
    mockPrisma.cryptoRateLog.create.mockResolvedValue({ id: 'r1' })
    mockPrisma.cryptoPayment.update.mockResolvedValue({})
  })

  it('elutasít érvénytelen callback tokennel', async () => {
    const { tokenHash } = generateCallbackToken()
    mockPrisma.cryptoPayment.findUnique.mockResolvedValue({
      id: 'cp1',
      orderId: 'ORD-1',
      status: 'pending',
      priceAmountHuf: 5000,
      payCurrency: 'USDC',
      providerOrderId: '42',
      callbackTokenHash: tokenHash,
      txHash: null,
    })

    const res = await processCoingateWebhook({ id: 42, status: 'paid', token: 'rossz' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.code).toBe('invalid_token')
  })

  it('paid eseménynél létrehozza a főkönyvet és árfolyam-naplót', async () => {
    const { token, tokenHash } = generateCallbackToken()
    mockPrisma.cryptoPayment.findUnique.mockResolvedValue({
      id: 'cp1',
      orderId: 'ORD-1',
      status: 'pending',
      priceAmountHuf: 10000,
      payCurrency: 'ETH',
      providerOrderId: '42',
      callbackTokenHash: tokenHash,
      txHash: null,
    })

    const res = await processCoingateWebhook(
      { id: 42, status: 'paid', token, pay_amount: '0.25' },
      { verifyRemoteStatus: false }
    )
    expect(res.ok).toBe(true)
    expect(mockPrisma.cryptoLedgerEntry.create).toHaveBeenCalled()
    expect(mockPrisma.cryptoRateLog.create).toHaveBeenCalled()
    const ledgerData = mockPrisma.cryptoLedgerEntry.create.mock.calls[0][0].data
    expect(ledgerData.rateSource).toBe('coingate_webhook')
    expect(new Prisma.Decimal(ledgerData.cryptoAmount).equals(new Prisma.Decimal('0.25'))).toBe(true)
  })

  it('idempotens második paid webhooknál', async () => {
    const { token, tokenHash } = generateCallbackToken()
    mockPrisma.cryptoPayment.findUnique.mockResolvedValue({
      id: 'cp1',
      orderId: 'ORD-1',
      status: 'paid',
      priceAmountHuf: 10000,
      payCurrency: 'ETH',
      providerOrderId: '42',
      callbackTokenHash: tokenHash,
      txHash: null,
    })
    mockPrisma.cryptoLedgerEntry.findUnique.mockResolvedValue({
      id: 1,
      txHash: 'coingate:order:42',
    })

    const res = await processCoingateWebhook(
      { id: 42, status: 'paid', token, pay_amount: '0.25' },
      { verifyRemoteStatus: false }
    )
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.idempotent).toBe(true)
    expect(mockPrisma.cryptoLedgerEntry.create).not.toHaveBeenCalled()
  })
})