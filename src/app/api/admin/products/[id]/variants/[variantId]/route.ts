import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'

const patchSchema = z.object({
  size: z.string().optional().nullable(),
  label: z.string().optional().nullable(),
  stock: z.number().int().min(0).optional(),
  purchaseCostHuf: z.number().int().min(0).optional().nullable(),
  priceHuf: z.number().int().min(0).optional().nullable(),
  priceEur: z.number().int().min(0).optional().nullable(),
  active: z.boolean().optional(),
})

type Params = { params: { id: string; variantId: string } }

export async function PATCH(request: Request, { params }: Params) {
  if (!(await requireAdminPermission('products:write'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const body = await request.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const existing = await prisma.shopProductVariant.findFirst({
    where: { id: params.variantId, productId: params.id },
  })
  if (!existing) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  const variant = await prisma.shopProductVariant.update({
    where: { id: params.variantId },
    data: parsed.data,
  })
  return NextResponse.json({ variant })
}

export async function DELETE(_request: Request, { params }: Params) {
  if (!(await requireAdminPermission('products:write'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const existing = await prisma.shopProductVariant.findFirst({
    where: { id: params.variantId, productId: params.id },
  })
  if (!existing) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  await prisma.shopProductVariant.delete({ where: { id: params.variantId } })
  return NextResponse.json({ ok: true })
}