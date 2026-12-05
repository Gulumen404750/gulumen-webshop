import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { requireAdminPermission } from '@/lib/admin-auth'

export async function GET() {
  if (!(await requireAdminPermission('orders:read'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  if (!isDbConfigured()) return NextResponse.json({ disputes: [] })
  const disputes = await prisma.marketplaceDispute.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      reporter: { select: { email: true, name: true } },
    },
  })
  return NextResponse.json({ disputes })
}

const patchSchema = z.object({
  id: z.string(),
  status: z.enum(['open', 'in_review', 'resolved', 'rejected']),
  adminNote: z.string().optional(),
})

export async function PATCH(request: Request) {
  if (!(await requireAdminPermission('orders:write'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const body = await request.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const dispute = await prisma.marketplaceDispute.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status, adminNote: parsed.data.adminNote },
  })
  return NextResponse.json({ dispute })
}