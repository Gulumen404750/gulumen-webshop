import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getMarketplaceFeeConfig, setMarketplaceFeeConfig } from '@/lib/marketplace-fees'

export async function GET() {
  if (!(await requireAdminPermission('settings:write'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const fees = await getMarketplaceFeeConfig()
  return NextResponse.json({ fees })
}

const schema = z.object({
  sellerPercent: z.number().min(0).max(50),
  buyerPercent: z.number().min(0).max(50),
})

export async function PATCH(request: Request) {
  if (!(await requireAdminPermission('settings:write'))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })
  await setMarketplaceFeeConfig(parsed.data)
  return NextResponse.json({ fees: parsed.data })
}