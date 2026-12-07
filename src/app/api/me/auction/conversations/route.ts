import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import {
  getOrCreateAuctionConversation,
  listMyAuctionConversations,
} from '@/lib/auction-direct-messaging'
import { isAuctionE2eMessagingLive } from '@/lib/auction-messaging-feature'

export async function GET(request: Request) {
  if (!(await isAuctionE2eMessagingLive())) {
    return NextResponse.json({ error: 'messaging_not_live' }, { status: 503 })
  }
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const rows = await listMyAuctionConversations(userId)
  return NextResponse.json({
    conversations: rows.map((c) => ({
      id: c.id,
      sellerProfileId: c.sellerProfileId,
      sellerDisplayName: c.sellerProfile.displayName,
      buyerUserId: c.buyerUserId,
      sellerUserId: c.sellerUserId,
      updatedAt: c.updatedAt,
      counterpartyLabel:
        userId === c.buyerUserId
          ? c.sellerProfile.displayName
          : c.buyer.name?.trim() || 'Vásárló',
      contextListingId: c.contextListingId,
      contextListingTitle: c.contextListingTitle,
    })),
  })
}

export async function POST(request: Request) {
  if (!(await isAuctionE2eMessagingLive())) {
    return NextResponse.json({ error: 'messaging_not_live' }, { status: 503 })
  }
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: { sellerProfileId?: string; contextListingId?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  if (!body.sellerProfileId) {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }

  const result = await getOrCreateAuctionConversation({
    buyerUserId: userId,
    sellerProfileId: body.sellerProfileId,
    contextListingId: body.contextListingId,
  })
  if (!result.ok) {
    return NextResponse.json({ error: result.code }, { status: result.code === 'seller_not_found' ? 404 : 409 })
  }
  return NextResponse.json({ conversation: result.conversation })
}