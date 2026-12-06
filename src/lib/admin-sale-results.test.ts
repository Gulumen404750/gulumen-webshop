import { describe, expect, it } from 'vitest'
import {
  buildSaleResultsReport,
  computeProductSaleMetrics,
  netLineFromOrderRefund,
  type SaleOrderRow,
  type SaleProductConfig,
} from '@/lib/admin-sale-results'
import { isRevenueEligibleShopOrder } from '@/lib/order-revenue-eligibility'

const product: SaleProductConfig = {
  id: 'p1',
  name: 'Teszt termék',
  sku: 'SKU1',
  priceHuf: 1000,
  discountPriceHuf: 800,
  onSale: true,
  saleStartAt: new Date('2026-06-01T08:00:00.000Z'),
  saleEndAt: new Date('2026-06-15T08:00:00.000Z'),
  type: 'stock',
}

function order(partial: Partial<SaleOrderRow> & Pick<SaleOrderRow, 'id' | 'createdAt'>): SaleOrderRow {
  return {
    status: 'paid',
    customerEmail: 'buyer@example.com',
    refundedAmount: 0,
    refundStatus: 'none',
    items: [],
    ...partial,
  }
}

describe('admin-sale-results', () => {
  it('excludes unpaid and e2e test orders', () => {
    expect(isRevenueEligibleShopOrder({ status: 'payment_pending', customerEmail: 'a@b.c' })).toBe(false)
    expect(isRevenueEligibleShopOrder({ status: 'paid', customerEmail: 'e2e-abc@test.local' })).toBe(false)
    expect(isRevenueEligibleShopOrder({ status: 'paid', customerEmail: 'ok@x.hu' })).toBe(true)
  })

  it('applies partial refund to line revenue and qty', () => {
    const o: SaleOrderRow = {
      id: 'o1',
      status: 'paid',
      customerEmail: 'x@y.z',
      createdAt: new Date(),
      refundedAmount: 500,
      refundStatus: 'partial',
      items: [{ productId: 'p1', qty: 2, priceHuf: 500 }],
    }
    const net = netLineFromOrderRefund(o, { priceHuf: 500, qty: 2 })
    expect(net.netRevenueHuf).toBe(500)
    expect(net.netQty).toBe(1)
  })

  it('counts sale units in window and baseline before', () => {
    const now = new Date('2026-06-10T12:00:00.000Z')
    const orders: SaleOrderRow[] = [
      order({
        id: 'sale1',
        createdAt: new Date('2026-06-05T10:00:00.000Z'),
        items: [{ productId: 'p1', qty: 2, priceHuf: 800 }],
      }),
      order({
        id: 'base1',
        createdAt: new Date('2026-05-28T10:00:00.000Z'),
        items: [{ productId: 'p1', qty: 1, priceHuf: 1000 }],
      }),
    ]
    const m = computeProductSaleMetrics(product, orders, now)
    expect(m.saleUnits).toBe(2)
    expect(m.saleRevenueHuf).toBe(1600)
    expect(m.baselineUnits).toBe(1)
    expect(m.unitDelta).toBe(1)
  })

  it('running phase only includes active sale', () => {
    const now = new Date('2026-06-10T12:00:00.000Z')
    const closed: SaleProductConfig = {
      ...product,
      id: 'p2',
      saleEndAt: new Date('2026-05-01T08:00:00.000Z'),
    }
    const runningReport = buildSaleResultsReport([product, closed], [], 'running', now)
    expect(runningReport.sales.length).toBe(1)
    const closedReport = buildSaleResultsReport([product, closed], [], 'closed', now)
    expect(closedReport.sales.length).toBe(1)
    expect(closedReport.sales[0]?.products[0]?.productId).toBe('p2')
  })

  it('missing sale start yields null baseline not zero', () => {
    const noStart: SaleProductConfig = {
      ...product,
      saleStartAt: null,
    }
    const m = computeProductSaleMetrics(noStart, [], new Date())
    expect(m.baselineUnits).toBeNull()
    expect(m.unitDelta).toBeNull()
  })
})