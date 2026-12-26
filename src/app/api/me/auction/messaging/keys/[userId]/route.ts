import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isAuctionE2eMessagingLive } from '@/lib/auction-messaging-feature'
import { findAuctionConversationForUser } from '@/lib/auction-direct-messaging'

/** Csak olyan felhasználó kulcsa, akivel van (vagy lehet) beszélgetésed. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  if (!(await isAuctionE2eMessagingLive())) {
    return NextResponse.json({ error: 'messaging_not_live' }, { status: 503 })
  }
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const me = await resolveSessionUserId(session)
  if (!me) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const { userId: targetUserId } = await params
  if (targetUserId === me) {
    return NextResponse.json({ error: 'self' }, { status: 400 })
  }

  const url = new URL(request.url)
  const sellerProfileId = url.searchParams.get('sellerProfileId')?.trim()

  const conv = await prisma.auctionDirectConversation.findFirst({
    where: {
      OR: [
        { buyerUserId: me, sellerUserId: targetUserId },
        { buyerUserId: targetUserId, sellerUserId: me },
      ],
    },
  })
  let allowed = Boolean(conv)
  if (!allowed && sellerProfileId) {
    const profile = await prisma.sellerProfile.findUnique({
      where: { id: sellerProfileId },
      select: { userId: true, suspended: true },
    })
    if (profile && !profile.suspended && profile.userId === targetUserId && profile.userId !== me) {
      allowed = true
    }
  }
  if (!allowed) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }
  if (conv && !(await findAuctionConversationForUser(conv.id, me))) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  }

  const key = await prisma.auctionMessagingPublicKey.findUnique({
    where: { userId: targetUserId },
  })
  if (!key) return NextResponse.json({ error: 'key_not_published' }, { status: 404 })
  return NextResponse.json({ publicKeyJwk: key.publicKeyJwk })
}