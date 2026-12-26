import type { Prisma } from '@prisma/client'
import {
  InventoryChannelConflictError,
  type InventorySalesChannel,
  lockKey as memoryLockKey,
} from '@/lib/inventory-channel-lock'

function keyFor(sku?: string | null, productId?: string | null): string | null {
  return memoryLockKey(sku, productId)
}

export async function assertDbInventoryChannelAvailable(
  tx: Prisma.TransactionClient,
  params: {
    sku?: string | null
    productId?: string | null
    channel: InventorySalesChannel
    referenceId: string
  }
): Promise<void> {
  const key = keyFor(params.sku, params.productId)
  if (!key) return
  const existing = await tx.inventoryChannelLock.findUnique({ where: { lockKey: key } })
  if (!existing) return
  if (existing.channel === params.channel && existing.referenceId === params.referenceId) return
  // A shop csatorna több párhuzamos rendelést enged; csak az aukciós zár tilt.
  if (params.channel === 'shop' && existing.channel === 'shop') return
  throw new InventoryChannelConflictError(
    existing.channel as InventorySalesChannel,
    existing.referenceId
  )
}

export async function registerDbInventoryChannelLock(
  tx: Prisma.TransactionClient,
  params: {
    sku?: string | null
    productId?: string | null
    channel: InventorySalesChannel
    referenceId: string
  }
): Promise<void> {
  await assertDbInventoryChannelAvailable(tx, params)
  const key = keyFor(params.sku, params.productId)
  if (!key) return
  try {
    await tx.inventoryChannelLock.create({
      data: {
        lockKey: key,
        sku: params.sku ?? null,
        productId: params.productId ?? null,
        channel: params.channel,
        referenceId: params.referenceId,
      },
    })
  } catch (e: unknown) {
    const code =
      e && typeof e === 'object' && 'code' in e ? String((e as { code: string }).code) : ''
    if (code === 'P2002') {
      const existing = await tx.inventoryChannelLock.findUnique({ where: { lockKey: key } })
      if (existing) {
        throw new InventoryChannelConflictError(
          existing.channel as InventorySalesChannel,
          existing.referenceId
        )
      }
    }
    throw e
  }
}

export async function releaseDbInventoryChannelLock(
  tx: Prisma.TransactionClient,
  params: {
    sku?: string | null
    productId?: string | null
    channel: InventorySalesChannel
    referenceId: string
  }
): Promise<void> {
  const key = keyFor(params.sku, params.productId)
  if (!key) return
  const existing = await tx.inventoryChannelLock.findUnique({ where: { lockKey: key } })
  if (!existing) return
  if (existing.channel !== params.channel || existing.referenceId !== params.referenceId) return
  await tx.inventoryChannelLock.delete({ where: { lockKey: key } })
}