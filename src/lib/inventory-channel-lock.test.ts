import { describe, expect, it } from 'vitest'
import {
  assertShopCartItemType,
  InventoryChannelConflictError,
  registerInventoryChannelLock,
  releaseInventoryChannelLock,
  type InventoryLockStore,
} from '@/lib/inventory-channel-lock'

describe('inventory-channel-lock', () => {
  it('blocks shop lock when auction holds same SKU', () => {
    const store: InventoryLockStore = new Map()
    registerInventoryChannelLock(store, {
      sku: 'BK-28',
      channel: 'auction',
      referenceId: 'listing-1',
    })
    expect(() =>
      registerInventoryChannelLock(store, {
        sku: 'BK-28',
        channel: 'shop',
        referenceId: 'product-1',
      })
    ).toThrow(InventoryChannelConflictError)
  })

  it('releases lock for matching reference', () => {
    const store: InventoryLockStore = new Map()
    registerInventoryChannelLock(store, {
      productId: 'p1',
      channel: 'auction',
      referenceId: 'listing-1',
    })
    releaseInventoryChannelLock(store, {
      productId: 'p1',
      channel: 'auction',
      referenceId: 'listing-1',
    })
    registerInventoryChannelLock(store, {
      productId: 'p1',
      channel: 'shop',
      referenceId: 'product-1',
    })
    expect(store.size).toBe(1)
  })

  it('rejects auction_win in shop cart', () => {
    expect(() => assertShopCartItemType('auction_win')).toThrow(/auction_items_must_not_use_shop_cart/)
  })
})