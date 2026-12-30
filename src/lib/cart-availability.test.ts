import { describe, expect, it } from 'vitest'
import { unavailableCartProductIds, removeUnavailableCartLines } from './cart-availability'

describe('cart product availability', () => {
  it('rejects missing, inactive and archived products without deleting valid IDs', () => {
    expect(unavailableCartProductIds(['missing', 'inactive', 'archived', 'valid', 'missing', 'dev'], [
      { id: 'inactive', active: false, archived: false }, { id: 'archived', active: true, archived: true },
      { id: 'valid', active: true, archived: false }, { id: 'dev' },
    ])).toEqual(['missing', 'inactive', 'archived'])
  })
  it('removes all color variants of the deleted product and leaves the other line untouched', () => {
    const keep = { productId: 'keep', qty: 3, options: { colorName: 'green' } }
    const items = [{ productId: 'deleted', qty: 1, options: { colorName: 'blue' } }, keep,
      { productId: 'deleted', qty: 2, options: { colorName: 'red' } }]
    expect(removeUnavailableCartLines(items, ['deleted'])).toEqual([keep])
    expect(removeUnavailableCartLines(items, [])).toBe(items)
  })
})
