import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('cart shipping estimate wiring', () => {
  const cart = readFileSync(join(process.cwd(), 'src/app/kosar/page.tsx'), 'utf-8')
  const checkout = readFileSync(join(process.cwd(), 'src/app/fizetes/page.tsx'), 'utf-8')

  it('shows the shared checkout shipping fee as an estimate on the cart', () => {
    expect(cart).toContain('computeCheckoutTotals')
    expect(cart).toContain('shippingHuf')
    expect(cart).toContain('finalTotalHuf')
    expect(cart).toContain("t('cart.shippingEstimate')")
    expect(cart).toContain("t('cart.estimatedTotal')")
    expect(cart).not.toContain('const displayTotalHuf = merchandiseTotalHuf')
  })

  it('keeps checkout on the exact shipping amount from the same totals', () => {
    expect(checkout).toContain('const shippingHuf = checkoutPreview.shippingHuf')
    expect(checkout).toContain('const cardTotalHuf = checkoutPreview.finalTotalHuf')
    expect(checkout).toContain("t('payment.shippingFee')")
    expect(checkout).not.toContain('cart.shippingEstimate')
  })
})