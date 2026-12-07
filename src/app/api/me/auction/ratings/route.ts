import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { createSellerRating } from '@/lib/auction-service'
const schema = z.object({
  auctionOrderId: z.string(),
  stars: z.number().int().min(1).max(5),
  comment: z.string().max(2000).optional(),
})

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })

  try {
    const rating = await createSellerRating({
      reviewerUserId: userId,
      auctionOrderId: parsed.data.auctionOrderId,
      stars: parsed.data.stars,
      comment: parsed.data.comment,
    })
    return NextResponse.json({ rating }, { status: 201 })
  } catch (e) {
    const code = e instanceof Error ? e.message : 'invalid'
    const status =
      code === 'order_not_found'
        ? 404
        : code === 'already_rated' || code === 'receipt_not_confirmed' || code === 'payment_required'
          ? 409
          : 403
    return NextResponse.json({ error: code }, { status })
  }
}