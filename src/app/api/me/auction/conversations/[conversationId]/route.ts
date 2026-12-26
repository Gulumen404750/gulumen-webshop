import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { findAuctionConversationForUser } from '@/lib/auction-direct-messaging'
import { isAuctionE2eMessagingLive } from '@/lib/auction-messaging-feature'
import { prisma } from '@/lib/prisma'

/** Harmadik fél ne férjen a beszélgetés metaadataihoz sem. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ conversationId: string }> }
) {
  if (!(await isAuctionE2eMessagingLive())) {
    return NextResponse.json({ error: 'messaging_not_live' }, { status: 503 })
  }
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const { conversationId } = await params
  const conv = await findAuctionConversationForUser(conversationId, userId)
  if (!conv) return NextResponse.json({ error: 'forbidden' }, { status: 403 })

  const meta = await prisma.auctionDirectConversation.findUnique({
    where: { id: conv.id },
    select: {
      id: true,
      buyerUserId: true,
      sellerUserId: true,
      sellerProfileId: true,
      sellerProfile: { select: { displayName: true } },
    },
  })
  return NextResponse.json({ conversation: meta })
}