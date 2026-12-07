import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { isAuctionE2eMessagingLive } from '@/lib/auction-messaging-feature'

export const runtime = 'nodejs'

export async function PUT(request: Request) {
  if (!(await isAuctionE2eMessagingLive())) {
    return NextResponse.json({ error: 'messaging_not_live' }, { status: 503 })
  }
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  let body: { publicKeyJwk?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  if (!body.publicKeyJwk || typeof body.publicKeyJwk !== 'object') {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }

  await prisma.auctionMessagingPublicKey.upsert({
    where: { userId },
    create: { userId, publicKeyJwk: body.publicKeyJwk as object },
    update: { publicKeyJwk: body.publicKeyJwk as object },
  })
  return NextResponse.json({ ok: true })
}