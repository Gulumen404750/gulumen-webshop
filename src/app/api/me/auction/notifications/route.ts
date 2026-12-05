import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import {
  listAuctionNotifications,
  markAllAuctionNotificationsRead,
  markAuctionNotificationRead,
  countUnreadAuctionNotifications,
} from '@/lib/auction-notifications'

export async function GET(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const items = await listAuctionNotifications(userId)
  const unread = await countUnreadAuctionNotifications(userId)
  return NextResponse.json({ items, unread })
}

export async function PATCH(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { id?: string; all?: boolean } | null
  if (body?.all) {
    await markAllAuctionNotificationsRead(userId)
    return NextResponse.json({ ok: true })
  }
  if (body?.id) {
    await markAuctionNotificationRead(userId, body.id)
    return NextResponse.json({ ok: true })
  }
  return NextResponse.json({ error: 'validation' }, { status: 400 })
}