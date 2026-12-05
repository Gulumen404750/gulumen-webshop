import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { createSellerRating } from '@/lib/auction-service'
import { prisma } from '@/lib/prisma'

const schema = z.object({
  listingId: z.string(),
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

  const listing = await prisma.auctionListing.findUnique({
    where: { id: parsed.data.listingId },
    select: { sellerProfileId: true },
  })
  if (!listing) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  try {
    const rating = await createSellerRating({
      reviewerUserId: userId,
      sellerProfileId: listing.sellerProfileId,
      listingId: parsed.data.listingId,
      stars: parsed.data.stars,
      comment: parsed.data.comment,
    })
    return NextResponse.json({ rating }, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'duplicate_or_invalid' }, { status: 409 })
  }
}