import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminPermission } from '@/lib/admin-auth'
import { isDbConfigured } from '@/lib/prisma'
import { executeBulkSale } from '@/lib/admin-bulk-sale'

const bulkSaleSchema = z
  .object({
    productIds: z.array(z.string().min(1)).min(1).max(200),
    percentOff: z.number().min(1).max(99),
    saleStartAt: z.string().datetime(),
    saleEndAt: z.string().datetime(),
  })
  .superRefine((data, ctx) => {
    const start = new Date(data.saleStartAt).getTime()
    const end = new Date(data.saleEndAt).getTime()
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid sale dates', path: ['saleStartAt'] })
      return
    }
    if (end <= start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'saleEndAt must be after saleStartAt',
        path: ['saleEndAt'],
      })
    }
  })

/**
 * PATCH /api/admin/products/bulk-sale
 * Kijelölt termékek közös akciója (%, kezdet/vég UTC ISO-ban).
 */
export async function PATCH(request: Request) {
  const gate = await requireAdminPermission('products:write')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = bulkSaleSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Érvénytelen adatok.', details: parsed.error.flatten() },
      { status: 400 }
    )
  }

  const { productIds, percentOff, saleStartAt, saleEndAt } = parsed.data
  const result = await executeBulkSale({
    ids: productIds,
    percentOff,
    saleStartAt: new Date(saleStartAt),
    saleEndAt: new Date(saleEndAt),
    actor: gate.actor,
    request,
  })

  if (result.updated === 0 && result.failed === 0) {
    return NextResponse.json({ error: 'Egyetlen termék sem található.' }, { status: 404 })
  }

  const ok = result.failed === 0
  return NextResponse.json({
    ok,
    updated: result.updated,
    failed: result.failed,
    results: result.results,
    missingIds: result.missingIds,
    ...(ok
      ? { message: `Akció mentve: ${result.updated} termék.` }
      : {
          error: `Részleges hiba: ${result.failed} termék nem menthető.`,
        }),
  }, { status: ok ? 200 : 207 })
}