import { describe, expect, it } from 'vitest'
import { Prisma } from '@prisma/client'
import { computeTreasuryFromWebhook, ledgerTxHashKey } from '@/lib/coingate/treasury'

describe('computeTreasuryFromWebhook', () => {
  it('HUF/kriptó árfolyam pay_amount alapján', () => {
    const result = computeTreasuryFromWebhook({
      orderId: 'O1',
      salePriceHuf: 10000,
      asset: 'ETH',
      payAmountStr: '0.5',
      providerOrderId: '99',
      webhookPayload: { pay_amount: '0.5' },
    })
    expect(result).not.toBeNull()
    expect(result!.cryptoAmount.equals(new Prisma.Decimal('0.5'))).toBe(true)
    expect(result!.rateHufPerUnit.equals(new Prisma.Decimal('20000'))).toBe(true)
    expect(result!.rateKnown).toBe(true)
    expect(result!.ledgerTxHashKey).toBe(ledgerTxHashKey(undefined, '99'))
  })

  it('hiányzó pay_amount esetén null (külön főkönyvi ág)', () => {
    const result = computeTreasuryFromWebhook({
      orderId: 'O1',
      salePriceHuf: 10000,
      asset: 'SOL',
      payAmountStr: null,
      providerOrderId: '12',
      webhookPayload: {},
    })
    expect(result).toBeNull()
  })
})