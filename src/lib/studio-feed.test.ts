import { describe, expect, it } from 'vitest'
import { buildStudioLines, isOrderPrintable, type StudioFeedOrder } from '@/lib/studio-feed'

const ALLOWED = [
  'order_id', 'line_id', 'position', 'sku', 'product_name', 'qty',
  'material', 'color', 'printable', 'revision', 'created_at',
]

function order(over: Partial<StudioFeedOrder> = {}): StudioFeedOrder {
  return {
    id: 'ord_1',
    status: 'paid',
    createdAt: new Date('2026-12-28T13:40:00.000Z'),
    paidAt: new Date('2026-12-28T13:41:00.000Z'),
    refundStatus: 'none',
    cancelRequestedAt: null,
    items: [
      {
        id: 'item_1',
        productId: 'p1',
        qty: 2,
        fulfillmentType: 'stock',
        name: 'Szivacstartó',
        sku: null,
        parameters: { colorName: 'Fekete', colorHex: '#000000', materialName: 'PLA' },
      },
    ],
    ...over,
  }
}

describe('buildStudioLines', () => {
  it('csak a szerződésben engedett mezőket adja ki', () => {
    const [line] = buildStudioLines([order()], new Map([['p1', 'GUL-2221']]))
    expect(Object.keys(line).sort()).toEqual([...ALLOWED].sort())
    expect(line).toMatchObject({
      order_id: 'ord_1', line_id: 'item_1', sku: 'GUL-2221', qty: 2,
      material: 'PLA', color: '#000000', printable: true,
      created_at: '2026-12-28T13:41:00.000Z',
    })
  })

  it('hiányzó színt és cikkszámot nem talál ki', () => {
    const o = order()
    o.items[0].parameters = null
    const [line] = buildStudioLines([o])
    expect(line).toMatchObject({ sku: '', color: '', material: '' })
  })

  it('az alapszín csak a hiányzó színt pótolja', () => {
    const o = order()
    expect(buildStudioLines([o], new Map(), '#FFFFFF')[0].color).toBe('#000000')
    o.items[0].parameters = { materialName: 'PLA' }
    expect(buildStudioLines([o], new Map(), '#FFFFFF')[0].color).toBe('#FFFFFF')
  })
})

describe('isOrderPrintable', () => {
  it.each([
    [{}, true],
    [{ refundStatus: 'partial' }, true],
    [{ refundStatus: 'full' }, false],
    [{ refundStatus: 'dispute:dp_1' }, false],
    [{ cancelRequestedAt: new Date() }, false],
    [{ status: 'fulfilled' }, false],
    [{ paidAt: null }, false],
  ])('%o → %s', (over, expected) => {
    expect(isOrderPrintable(order(over))).toBe(expected)
  })
})
