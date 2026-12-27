import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import {
  stripeRefundCoversAmountPaid,
  stripeRefundedAmountInPaidUnits,
} from '@/lib/checkout-payment-methods'
import { splitWalletBalances } from '@/lib/gamification/purchase-points'
import { sumAvailableGiftPoints } from '@/lib/gamification/gift-points'
import { checkoutErrorI18nKey } from '@/lib/checkout-client-errors'
import { FREE_SHIPPING_THRESHOLD } from '@/lib/gamification/constants'
import { FREE_SHIPPING_THRESHOLD_HUF_DEFAULT } from '@/lib/shipping/free-shipping-settings'

describe('batch 2 money and points', () => {
  it('does not classify a small new-format HUF partial refund as full', () => {
    expect(
      stripeRefundedAmountInPaidUnits({
        amountPaid: 20_000,
        amountRefunded: 30_000,
        currency: 'huf',
        chargeAmount: 2_000_000,
      })
    ).toBe(300)
    expect(
      stripeRefundCoversAmountPaid({
        amountPaid: 20_000,
        amountRefunded: 30_000,
        currency: 'huf',
        chargeAmount: 2_000_000,
      })
    ).toBe(false)
  })

  it('keeps expired gift remainder out of the gift wallet split', () => {
    const now = new Date('2026-10-01T00:00:00.000Z')
    const gift = sumAvailableGiftPoints(
      [{ remaining: 500, expiresAt: new Date('2026-09-01T00:00:00.000Z') }],
      now
    )
    expect(gift).toBe(0)
    expect(splitWalletBalances(500, gift)).toEqual({ giftBalance: 0, activityBalance: 500 })
  })

  it('maps mixed-cart checkout errors to i18n', () => {
    expect(checkoutErrorI18nKey('mixed_cart_blocked', 400)).toBe('payment.errorMixedCart')
  })

  it('keeps the shop free-shipping threshold at 25 000 Ft', () => {
    expect(FREE_SHIPPING_THRESHOLD).toBe(25_000)
    expect(FREE_SHIPPING_THRESHOLD_HUF_DEFAULT).toBe(25_000)
  })

  it('wires gift expiry, sourcing restore, transactional holds, and destination shipping', () => {
    const gift = readFileSync(join(process.cwd(), 'src/lib/gamification/gift-points.ts'), 'utf-8')
    const fail = readFileSync(
      join(process.cwd(), 'src/app/api/admin/sourcing/[orderId]/fail/route.ts'),
      'utf-8'
    )
    const holds = readFileSync(join(process.cwd(), 'src/lib/checkout-holds.ts'), 'utf-8')
    const refund = readFileSync(join(process.cwd(), 'src/lib/shop-payment-refund.ts'), 'utf-8')
    const checkout = readFileSync(join(process.cwd(), 'src/app/api/checkout/route.ts'), 'utf-8')
    const cron = readFileSync(join(process.cwd(), '.github/workflows/gulumen-shop-cron.yml'), 'utf-8')

    expect(gift).toMatch(/expireDueGiftPoints/)
    expect(gift).toMatch(/gift-expire:/)
    expect(cron).toMatch(/expire-gift-points/)
    expect(fail).toMatch(/restoreRewardsAfterSourcingFail/)
    expect(holds).toMatch(/\$transaction/)
    expect(holds).toMatch(/checkoutHoldState/)
    expect(holds).toMatch(/adminDisabled/)
    expect(refund).toMatch(/partial/)
    expect(refund).toMatch(/clawBackPoints/)
    expect(refund).not.toMatch(/earned points reversal failed/)
    expect(checkout).toMatch(/mixed_cart_blocked/)
    expect(checkout).toMatch(/destinationCountry/)
  })
})
