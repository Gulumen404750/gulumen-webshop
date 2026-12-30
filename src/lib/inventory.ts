/**
 * Atomi készletkezelés – TOCTOU / oversell védelem.
 * stock < 0 = végtelen (nem csökkentünk).
 * UPDATE ... WHERE stock < 0 OR stock >= qty; 0 sor → OutOfStockException.
 */

import { prisma, isDbConfigured } from '@/lib/prisma'

export class OutOfStockException extends Error {
  constructor(public productId: string) {
    super('Out of stock')
    this.name = 'OutOfStockException'
  }
}

export class ProductUnavailableException extends Error {
  constructor(public productId: string) {
    super('Product no longer available')
    this.name = 'ProductUnavailableException'
  }
}

/** Lock every checkout product until the order transaction commits; covers stock and sourcing. */
export async function assertProductsAvailableForCheckout(
  productIds: readonly string[],
  tx: { $queryRaw: typeof prisma.$queryRaw }
): Promise<void> {
  for (const productId of [...new Set(productIds)].sort()) {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Product" WHERE id = ${productId} AND active = TRUE AND archived = FALSE FOR UPDATE
    `
    if (rows.length === 0) throw new ProductUnavailableException(productId)
  }
}

export type StockItem = { productId: string; qty: number }

type TxClient = {
  $executeRaw: typeof prisma.$executeRaw
}

/**
 * Atomian csökkenti a korlátozott készletet.
 * Végtelen stock (< 0) érintetlen marad.
 */
export async function decrementStockAtomic(
  items: StockItem[],
  tx: TxClient = prisma
): Promise<void> {
  if (!isDbConfigured()) return
  for (const { productId, qty } of items) {
    if (qty < 1) continue
    const updated = await tx.$executeRaw`
      UPDATE "Product"
      SET
        stock = CASE WHEN stock < 0 THEN stock ELSE stock - ${qty} END,
        "updatedAt" = NOW()
      WHERE id = ${productId}
        AND active = TRUE AND archived = FALSE
        AND (stock < 0 OR stock >= ${qty})
    `
    if (Number(updated) === 0) {
      throw new OutOfStockException(productId)
    }
  }
}

/** Készlet visszaírása (csak ha stock >= 0 volt / korlátozott). */
export async function restoreStockAtomic(
  items: StockItem[],
  tx: TxClient = prisma
): Promise<void> {
  if (!isDbConfigured()) return
  for (const { productId, qty } of items) {
    if (qty < 1) continue
    await tx.$executeRaw`
      UPDATE "Product"
      SET
        stock = CASE WHEN stock < 0 THEN stock ELSE stock + ${qty} END,
        "updatedAt" = NOW()
      WHERE id = ${productId}
    `
  }
}
