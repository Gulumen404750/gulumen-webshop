import { prisma } from '@/lib/prisma'
import { logAdminAction } from '@/lib/admin-audit'
import type { AdminActor } from '@/lib/admin-rbac'
import { revalidateShopProducts } from '@/lib/revalidate-shop'

export function computeSaleDiscountPriceHuf(priceHuf: number, percentOff: number): number {
  return Math.max(0, Math.round(priceHuf * (1 - percentOff / 100)))
}

export type BulkSaleItemResult =
  | { id: string; name: string; ok: true }
  | { id: string; name: string; ok: false; error: string }

export async function executeBulkSale(opts: {
  ids: string[]
  percentOff: number
  saleStartAt: Date
  saleEndAt: Date
  actor: AdminActor
  request?: Request
}): Promise<{
  updated: number
  failed: number
  results: BulkSaleItemResult[]
  missingIds: string[]
}> {
  const ids = [...new Set(opts.ids.filter(Boolean))]
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      priceHuf: true,
      priceEur: true,
      type: true,
    },
  })

  const foundIds = new Set(products.map((p) => p.id))
  const missingIds = ids.filter((id) => !foundIds.has(id))
  const results: BulkSaleItemResult[] = []

  for (const id of missingIds) {
    results.push({ id, name: id, ok: false, error: 'Termék nem található.' })
  }

  let updated = 0
  let failed = 0

  for (const product of products) {
    if (product.type === 'sourcing_deal') {
      results.push({
        id: product.id,
        name: product.name,
        ok: false,
        error: 'Beszerzéses termék – stock akció nem állítható.',
      })
      failed += 1
      continue
    }
    if (product.priceHuf <= 0) {
      results.push({
        id: product.id,
        name: product.name,
        ok: false,
        error: 'Érvénytelen alapár (0 Ft).',
      })
      failed += 1
      continue
    }

    const discountPriceHuf = computeSaleDiscountPriceHuf(product.priceHuf, opts.percentOff)
    const ratio = product.priceHuf > 0 ? product.priceEur / product.priceHuf : 0
    const discountPriceEur = Math.max(0, Math.round(discountPriceHuf * ratio))

    if (discountPriceHuf >= product.priceHuf) {
      results.push({
        id: product.id,
        name: product.name,
        ok: false,
        error: 'A kedvezmény nem eredményez alacsonyabb árat.',
      })
      failed += 1
      continue
    }

    try {
      await prisma.product.update({
        where: { id: product.id },
        data: {
          onSale: true,
          discountPriceHuf,
          discountPriceEur,
          saleStartAt: opts.saleStartAt,
          saleEndAt: opts.saleEndAt,
        },
      })
      results.push({ id: product.id, name: product.name, ok: true })
      updated += 1
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Ismeretlen hiba.'
      results.push({ id: product.id, name: product.name, ok: false, error: msg })
      failed += 1
    }
  }

  if (updated > 0) {
    await revalidateShopProducts()
    await logAdminAction({
      action: 'product_bulk_sale',
      success: updated > 0 && failed === 0,
      request: opts.request,
      actor: opts.actor,
      details: { updated, failed, percentOff: opts.percentOff, missingIds },
    })
  }

  return { updated, failed, results, missingIds }
}