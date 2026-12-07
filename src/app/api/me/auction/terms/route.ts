import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import {
  AUCTION_TERMS_PATH,
  AUCTION_TERMS_VERSION,
  getAuctionTermsAcceptanceForUser,
  recordAuctionTermsAcceptance,
} from '@/lib/auction-terms'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  const row = await getAuctionTermsAcceptanceForUser(userId)
  return NextResponse.json({
    accepted: row.accepted,
    acceptedAt: row.auctionTermsAcceptedAt?.toISOString() ?? null,
    acceptedVersion: row.auctionTermsVersion,
    currentVersion: AUCTION_TERMS_VERSION,
    termsPath: AUCTION_TERMS_PATH,
    needsAcceptance: !row.accepted,
  })
}

const postSchema = z.object({
  accept: z.literal(true),
})

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const parsed = postSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'validation' }, { status: 400 })
  }

  const result = await recordAuctionTermsAcceptance(userId)
  return NextResponse.json({
    ok: true,
    accepted: true,
    acceptedAt: result.acceptedAt.toISOString(),
    version: result.version,
  })
}