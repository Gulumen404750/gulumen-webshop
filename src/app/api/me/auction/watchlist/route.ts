import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { resolveAuctionWatchlistForUser } from '@/lib/auction-watchlist-resolve'

export async function GET(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ listingIds: [], items: [] })

  const payload = await resolveAuctionWatchlistForUser(userId)
  return NextResponse.json(payload)
}

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  const body = (await request.json().catch(() => null)) as { listingId?: string } | null
  if (!body?.listingId) return NextResponse.json({ error: 'validation' }, { status: 400 })

  await prisma.auctionWatchlist.upsert({
    where: { userId_listingId: { userId, listingId: body.listingId } },
    create: { userId, listingId: body.listingId },
    update: {},
  })
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const url = new URL(request.url)
  const listingId = url.searchParams.get('listingId')
  if (!listingId) return NextResponse.json({ error: 'validation' }, { status: 400 })

  await prisma.auctionWatchlist.deleteMany({ where: { userId, listingId } })
  return NextResponse.json({ ok: true })
}