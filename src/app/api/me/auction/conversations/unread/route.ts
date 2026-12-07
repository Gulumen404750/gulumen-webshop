import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { countAuctionDirectUnreadTotal } from '@/lib/auction-direct-inbox'
import { isAuctionE2eMessagingLive } from '@/lib/auction-messaging-feature'

export async function GET(request: Request) {
  const live = await isAuctionE2eMessagingLive()
  if (!live) {
    return NextResponse.json({ totalUnread: 0, messagingLive: false })
  }
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const totalUnread = await countAuctionDirectUnreadTotal(userId)
  return NextResponse.json({ totalUnread, messagingLive: true })
}