import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import { buildAuctionDeliveryReceiptEmail } from './auction-email-templates'
import { createSellerTransferIfAllowed } from './stripe-connect-auction'
import { auctionSeparateChargeIntentData, sellerTransferAmountHuf, sellerTransferMode } from './auction-receipt-payout'
import {
  auctionOrderLoginPath,
  auctionOrderPageUrl,
  auctionOrderReceiptStatus,
  RECEIPT_PAYOUT_CONFIRM,
  sellerPayoutBuyerNotice,
  canBuyerDecideReceipt,
  canRecordVerifiedDelivery,
  decideSellerPayout,
  parseReceiptConfirmDays,
  receiptDeadlineAt,
  shouldAutoCloseReceipt,
  type ReceiptOrderSnapshot,
} from './auction-receipt-payout'

const paid: ReceiptOrderSnapshot = {
  id: 'ord-1',
  status: 'paid',
  deliveredAt: null,
  receiptDecision: null,
  payoutStatus: 'not_due',
  payoutReference: null,
}

describe('verified delivery and buyer decision', () => {
  it('does not treat the order page link as an approval', () => {
    const url = auctionOrderPageUrl('ord-1', 'https://www.gulumen.com')
    expect(url).toBe('https://www.gulumen.com/profil/aukcio/vasarlas/ord-1')
    expect(url).not.toMatch(/confirm|decision|approve/i)
    expect(auctionOrderLoginPath('ord-1')).toBe(
      '/profil?login=1&next=%2Fprofil%2Faukcio%2Fvasarlas%2Ford-1'
    )
  })

  it('names the waiting state only after verified delivery', () => {
    expect(
      auctionOrderReceiptStatus({ status: 'paid', deliveredAt: null, receiptDecision: null })
    ).toBe('Fizetve, kézbesítésre vár')
    expect(
      auctionOrderReceiptStatus({
        status: 'paid',
        deliveredAt: new Date('2026-12-01T10:00:00Z'),
        receiptDecision: null,
      })
    ).toBe('Kézbesítve, átvételi megerősítésre vár')
  })

  it('records delivery only once for a paid order', () => {
    expect(canRecordVerifiedDelivery(paid)).toBe(true)
    expect(canRecordVerifiedDelivery({ ...paid, status: 'pending_payment' })).toBe(false)
    const delivered = { ...paid, deliveredAt: new Date('2026-12-01T10:00:00Z') }
    expect(canRecordVerifiedDelivery(delivered)).toBe(false)
    expect(canBuyerDecideReceipt(delivered)).toBe(true)
    expect(canBuyerDecideReceipt(paid)).toBe(false)
  })

  it('shows a deadline from the configured number of days', () => {
    expect(parseReceiptConfirmDays('')).toBe(3)
    expect(parseReceiptConfirmDays('0')).toBe(1)
    expect(parseReceiptConfirmDays('14')).toBe(14)
    const delivered = new Date('2026-12-01T10:00:00Z')
    expect(receiptDeadlineAt(delivered, 3).toISOString()).toBe('2026-12-04T10:00:00.000Z')
  })
})

describe('seller payout', () => {
  const delivered: ReceiptOrderSnapshot = {
    ...paid,
    deliveredAt: new Date('2026-12-01T10:00:00Z'),
  }

  it('starts a simulated payout when the buyer accepts and nothing is disputed', () => {
    const decision = decideSellerPayout({
      order: { ...delivered, receiptDecision: 'accepted' },
      openDispute: false,
      transferMode: 'simulated' as const,
    })
    expect(decision).toMatchObject({
      status: 'released_simulated',
      reference: 'sim:ord-1',
      liveMoneyMoved: false,
      reason: 'simulated',
    })
  })

  it('holds payout on a problem or an open dispute', () => {
    expect(
      decideSellerPayout({
        order: { ...delivered, receiptDecision: 'problem' },
        openDispute: false,
        transferMode: 'simulated' as const,
      }).status
    ).toBe('held')
    expect(
      decideSellerPayout({
        order: { ...delivered, receiptDecision: 'accepted' },
        openDispute: true,
        transferMode: 'simulated' as const,
      }).status
    ).toBe('held')
  })

  it('does not pay before verified delivery or before the buyer acts', () => {
    expect(
      decideSellerPayout({
        order: { ...paid, receiptDecision: 'auto_accepted' },
        openDispute: false,
        transferMode: 'simulated' as const,
      }).reason
    ).toBe('not_delivered_or_unpaid')
    expect(
      decideSellerPayout({
        order: delivered,
        openDispute: false,
        transferMode: 'simulated' as const,
      }).reason
    ).toBe('awaiting_buyer')
  })

  it('does not record a second payout', () => {
    const again = decideSellerPayout({
      order: {
        ...delivered,
        receiptDecision: 'accepted',
        payoutStatus: 'released_simulated',
        payoutReference: 'sim:ord-1',
      },
      openDispute: false,
      transferMode: 'simulated' as const,
    })
    expect(again.reason).toBe('already_recorded')
    expect(again.reference).toBe('sim:ord-1')
    expect(again.liveMoneyMoved).toBe(false)
  })

  it('does not move money on a live key', () => {
    const decision = decideSellerPayout({
      order: { ...delivered, receiptDecision: 'accepted' },
      openDispute: false,
      transferMode: 'live_blocked',
    })
    expect(decision.status).toBe('live_unwired')
    expect(decision.liveMoneyMoved).toBe(false)
    expect(decision.reason).toBe('live_key_blocked')
  })

  it('plans one test transfer onto the connected balance, not the bank', () => {
    const decision = decideSellerPayout({
      order: { ...delivered, receiptDecision: 'accepted' },
      openDispute: false,
      transferMode: 'test',
    })
    expect(decision.status).toBe('on_stripe_balance')
    expect(decision.liveMoneyMoved).toBe(false)
    expect(decision.reason).toBe('on_connected_balance_not_bank')
    const again = decideSellerPayout({
      order: {
        ...delivered,
        receiptDecision: 'accepted',
        payoutStatus: 'on_stripe_balance',
        payoutReference: 'tr_test_1',
      },
      openDispute: false,
      transferMode: 'test',
    })
    expect(again.reason).toBe('already_recorded')
    expect(again.reference).toBe('tr_test_1')
  })

  it('blocks transfer after refund, chargeback, or problem', () => {
    expect(
      decideSellerPayout({
        order: { ...delivered, status: 'refunded', receiptDecision: 'accepted' },
        openDispute: false,
        transferMode: 'test',
      }).reason
    ).toBe('refund_or_chargeback')
    expect(
      decideSellerPayout({
        order: { ...delivered, receiptDecision: 'accepted', chargebackAt: new Date() },
        openDispute: false,
        transferMode: 'test',
      }).reason
    ).toBe('refund_or_chargeback')
    expect(
      decideSellerPayout({
        order: { ...delivered, receiptDecision: 'problem' },
        openDispute: false,
        transferMode: 'test',
      }).status
    ).toBe('held')
  })

  it('ignores rating when deciding payout', () => {
    const low = decideSellerPayout({
      order: { ...delivered, receiptDecision: 'accepted' },
      openDispute: false,
      transferMode: 'simulated' as const,
    })
    const skipped = decideSellerPayout({
      order: { ...delivered, receiptDecision: 'auto_accepted' },
      openDispute: false,
      transferMode: 'simulated' as const,
    })
    expect(low.status).toBe('released_simulated')
    expect(skipped.status).toBe('released_simulated')
  })
})

describe('separate charges and transfers', () => {
  it('keeps the buyer charge on the platform', () => {
    const intent = auctionSeparateChargeIntentData('ord-1')
    expect(intent.metadata.flow).toBe('separate_charges_and_transfers')
    expect(intent).not.toHaveProperty('transfer_data')
    expect(sellerTransferAmountHuf(10_000, 1_000)).toBe(9_000)
    const checkout = readFileSync(join(process.cwd(), 'src/lib/stripe-connect-auction.ts'), 'utf8')
    expect(checkout).not.toContain('transfer_data')
  })

  it('allows a test transfer only with a test key, flag, and connected account', () => {
    expect(
      sellerTransferMode({ secretKey: 'sk_live_x', transferTestEnabled: true, destinationAccountId: 'acct_1' })
    ).toBe('live_blocked')
    expect(
      sellerTransferMode({ secretKey: 'sk_test_x', transferTestEnabled: false, destinationAccountId: 'acct_1' })
    ).toBe('simulated')
    expect(
      sellerTransferMode({ secretKey: 'sk_test_x', transferTestEnabled: true, destinationAccountId: 'acct_1' })
    ).toBe('test')
  })

  it('creates one test transfer and refuses live or disabled modes', async () => {
    const create = vi.fn(async (_params: unknown, options: { idempotencyKey: string }) => {
      void options
      return { id: 'tr_test_1' }
    })
    const client = { transfers: { create } }
    expect(
      await createSellerTransferIfAllowed({
        mode: 'live_blocked',
        client,
        orderId: 'ord-1',
        amountHuf: 9000,
        destinationAccountId: 'acct_1',
      })
    ).toEqual({ error: 'live_key_blocked' })
    expect(
      await createSellerTransferIfAllowed({
        mode: 'simulated',
        client,
        orderId: 'ord-1',
        amountHuf: 9000,
        destinationAccountId: 'acct_1',
      })
    ).toEqual({ error: 'transfer_not_enabled' })
    expect(create).not.toHaveBeenCalled()
    const created = await createSellerTransferIfAllowed({
      mode: 'test',
      client,
      orderId: 'ord-1',
      amountHuf: 9000,
      destinationAccountId: 'acct_1',
      chargeId: 'ch_1',
    })
    expect(created).toEqual({ id: 'tr_test_1' })
    expect(create).toHaveBeenCalledOnce()
    expect(create.mock.calls[0]?.[1].idempotencyKey).toBe('auction-seller-transfer:ord-1')
    expect(create.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ amount: 900_000, currency: 'huf' }))
  })
})

describe('receipt confirmation dialog', () => {
  it('uses the Gulumen wording and does not call the payout paid', () => {
    expect(RECEIPT_PAYOUT_CONFIRM.title).toBe('Átvétel és kifizetés megerősítése')
    expect(RECEIPT_PAYOUT_CONFIRM.confirm).toBe('Megerősítem, az áru rendben van')
    expect(RECEIPT_PAYOUT_CONFIRM.cancel).toBe('Mégse')
    expect(sellerPayoutBuyerNotice('on_stripe_balance')).toBe(
      'Az összeg az eladó Stripe-egyenlegén van, a bankszámlájára még nem érkezett meg.'
    )
    expect(sellerPayoutBuyerNotice('on_stripe_balance')).not.toMatch(/Kifizetve/)
    expect(sellerPayoutBuyerNotice('released_simulated')).not.toMatch(/Kifizetve/)
    const ui = readFileSync(
      join(process.cwd(), 'src/components/auction/AuctionOrderRatingSection.tsx'),
      'utf8'
    )
    const openClick = ui.indexOf('setConfirmOpen(true)')
    const postCall = ui.indexOf('confirm-receipt')
    expect(openClick).toBeGreaterThan(-1)
    expect(postCall).toBeGreaterThan(openClick)
  })
})

describe('delivery email', () => {
  it('includes the order link and the deadline, and does not approve by opening it', () => {
    const mail = buildAuctionDeliveryReceiptEmail({
      listingTitle: 'Táska',
      orderId: 'ord-1',
      deadlineLabel: '2026. december 4. 11:00 (Európa/Budapest)',
      baseUrl: 'https://www.gulumen.com',
    })
    expect(mail.text).toContain('https://www.gulumen.com/profil/aukcio/vasarlas/ord-1')
    expect(mail.text).not.toContain('/auction/ord-1')
    expect(mail.text).toContain('2026. december 4. 11:00 (Európa/Budapest)')
    expect(mail.text).not.toMatch(/confirm=|decision=|approve=/)
    expect(mail.html).toContain('Megkaptam, rendben van')
    expect(mail.html).toContain('Problémát jelentek')
  })

  it('only the buyer route loads the order and login returns to that page', () => {
    const api = readFileSync(join(process.cwd(), 'src/lib/auction-receipt-service.ts'), 'utf8')
    const page = readFileSync(
      join(process.cwd(), 'src/app/profil/aukcio/vasarlas/[orderId]/page.tsx'),
      'utf8'
    )
    expect(api).toContain('where: { id: orderId, buyerUserId }')
    expect(api).not.toContain('export async function POST')
    expect(page).toContain('auctionOrderLoginPath')
    expect(page).not.toContain('confirm-receipt')
  })

  it('the receipt route is POST only', () => {
    const src = readFileSync(
      join(process.cwd(), 'src/app/api/me/auction/orders/[orderId]/confirm-receipt/route.ts'),
      'utf8'
    )
    expect(src).toContain('export async function POST')
    expect(src).not.toContain('export async function GET')
  })
})

describe('no-response auto close', () => {
  const deliveredAt = new Date('2026-12-01T10:00:00Z')
  const deadline = receiptDeadlineAt(deliveredAt, 3)
  const order: ReceiptOrderSnapshot = { ...paid, deliveredAt }

  it('closes only after the announced deadline and only with verified delivery', () => {
    expect(
      shouldAutoCloseReceipt({
        order,
        deadlineAt: deadline,
        now: new Date('2026-12-04T09:59:00Z'),
        openDispute: false,
      })
    ).toBe(false)
    expect(
      shouldAutoCloseReceipt({
        order,
        deadlineAt: deadline,
        now: new Date('2026-12-04T10:00:00Z'),
        openDispute: false,
      })
    ).toBe(true)
    expect(
      shouldAutoCloseReceipt({
        order: paid,
        deadlineAt: deadline,
        now: new Date('2026-12-10T10:00:00Z'),
        openDispute: false,
      })
    ).toBe(false)
  })

  it('does not auto-close twice or while a dispute is open', () => {
    expect(
      shouldAutoCloseReceipt({
        order: { ...order, receiptDecision: 'auto_accepted' },
        deadlineAt: deadline,
        now: new Date('2026-12-10T10:00:00Z'),
        openDispute: false,
      })
    ).toBe(false)
    expect(
      shouldAutoCloseReceipt({
        order,
        deadlineAt: deadline,
        now: new Date('2026-12-10T10:00:00Z'),
        openDispute: true,
      })
    ).toBe(false)
  })
})
