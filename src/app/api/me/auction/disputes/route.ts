import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { createMarketplaceDispute } from '@/lib/auction-service'

const schema = z.object({
  subject: z.string().min(3).max(200),
  body: z.string().min(10).max(5000),
  listingId: z.string().optional(),
  auctionOrderId: z.string().optional(),
})

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const dispute = await createMarketplaceDispute({
    reporterUserId: userId,
    ...parsed.data,
  })
  return NextResponse.json({ dispute }, { status: 201 })
}