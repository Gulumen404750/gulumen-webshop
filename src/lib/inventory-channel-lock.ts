/**
 * Shop vs auction inventory mutual exclusion (same physical SKU / product id).
 */

export type InventorySalesChannel = 'shop' | 'auction'

export type ChannelLockRecord = {
  sku?: string | null
  productId?: string | null
  channel: InventorySalesChannel
  referenceId: string
}

export class InventoryChannelConflictError extends Error {
  readonly code = 'inventory_channel_conflict' as const
  constructor(
    readonly existingChannel: InventorySalesChannel,
    readonly existingReferenceId: string
  ) {
    super(`Inventory locked for ${existingChannel}:${existingReferenceId}`)
    this.name = 'InventoryChannelConflictError'
  }
}

export type InventoryLockStore = Map<string, ChannelLockRecord>

export function lockKey(sku: string | null | undefined, productId: string | null | undefined): string | null {
  const s = sku?.trim()
  if (s) return `sku:${s}`
  const p = productId?.trim()
  if (p) return `product:${p}`
  return null
}

/** Register a channel lock; throws if another active channel holds the key. */
export function assertInventoryChannelAvailable(
  store: InventoryLockStore,
  params: {
    sku?: string | null
    productId?: string | null
    channel: InventorySalesChannel
    referenceId: string
  }
): void {
  const key = lockKey(params.sku, params.productId)
  if (!key) return
  const existing = store.get(key)
  if (!existing) return
  if (existing.channel === params.channel && existing.referenceId === params.referenceId) return
  if (params.channel === 'shop' && existing.channel === 'shop') return
  throw new InventoryChannelConflictError(existing.channel, existing.referenceId)
}

export function registerInventoryChannelLock(
  store: InventoryLockStore,
  params: {
    sku?: string | null
    productId?: string | null
    channel: InventorySalesChannel
    referenceId: string
  }
): void {
  assertInventoryChannelAvailable(store, params)
  const key = lockKey(params.sku, params.productId)
  if (!key) return
  store.set(key, {
    sku: params.sku ?? null,
    productId: params.productId ?? null,
    channel: params.channel,
    referenceId: params.referenceId,
  })
}

export function releaseInventoryChannelLock(
  store: InventoryLockStore,
  params: {
    sku?: string | null
    productId?: string | null
    channel: InventorySalesChannel
    referenceId: string
  }
): void {
  const key = lockKey(params.sku, params.productId)
  if (!key) return
  const existing = store.get(key)
  if (!existing) return
  if (existing.channel !== params.channel || existing.referenceId !== params.referenceId) return
  store.delete(key)
}

/** Cart guard: auction-won line items must not use the shop cart storage key. */
export const SHOP_CART_LINE_TYPES = ['product', 'sourcing_deal'] as const
export const AUCTION_CART_LINE_TYPES = ['auction_win'] as const

export function isShopCartLineType(type: string): boolean {
  return (SHOP_CART_LINE_TYPES as readonly string[]).includes(type)
}

export function assertShopCartItemType(type: string): void {
  if (isShopCartLineType(type)) return
  throw new Error('auction_items_must_not_use_shop_cart')
}