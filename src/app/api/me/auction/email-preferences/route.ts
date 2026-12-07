import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { prisma, isDbConfigured } from '@/lib/prisma'

export async function GET(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) {
    return NextResponse.json({
      emailVerified: false,
      outbid: false,
      endingFavorite: false,
    })
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      emailVerifiedAt: true,
      auctionEmailOutbidEnabled: true,
      auctionEmailEndingFavoriteEnabled: true,
    },
  })
  if (!user) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json({
    emailVerified: user.emailVerifiedAt != null,
    outbid: user.auctionEmailOutbidEnabled,
    endingFavorite: user.auctionEmailEndingFavoriteEnabled,
  })
}

const patchSchema = z.object({
  outbid: z.boolean().optional(),
  endingFavorite: z.boolean().optional(),
})

export async function PATCH(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })

  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })
  }

  const data: {
    auctionEmailOutbidEnabled?: boolean
    auctionEmailEndingFavoriteEnabled?: boolean
  } = {}
  if (parsed.data.outbid !== undefined) data.auctionEmailOutbidEnabled = parsed.data.outbid
  if (parsed.data.endingFavorite !== undefined) {
    data.auctionEmailEndingFavoriteEnabled = parsed.data.endingFavorite
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data,
    select: {
      emailVerifiedAt: true,
      auctionEmailOutbidEnabled: true,
      auctionEmailEndingFavoriteEnabled: true,
    },
  })

  return NextResponse.json({
    emailVerified: user.emailVerifiedAt != null,
    outbid: user.auctionEmailOutbidEnabled,
    endingFavorite: user.auctionEmailEndingFavoriteEnabled,
  })
}