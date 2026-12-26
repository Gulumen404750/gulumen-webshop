import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import {
  listAuctionConversationMessages,
  postAuctionDirectMessage,
} from '@/lib/auction-direct-messaging'
import { isAuctionE2eMessagingLive } from '@/lib/auction-messaging-feature'

const postSchema = z.object({
  ciphertext: z.string().min(8).max(500_000),
  iv: z.string().min(8).max(200),
})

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
  const messages = await listAuctionConversationMessages(conversationId, userId)
  if (!messages) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  return NextResponse.json({ messages })
}

export async function POST(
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
  const body = await request.json().catch(() => null)
  const parsed = postSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const result = await postAuctionDirectMessage({
    conversationId,
    senderUserId: userId,
    ciphertext: parsed.data.ciphertext,
    iv: parsed.data.iv,
  })
  if (!result.ok) {
    const status = result.code === 'forbidden' ? 403 : 400
    return NextResponse.json({ error: result.code }, { status })
  }
  return NextResponse.json({ message: result.message }, { status: 201 })
}