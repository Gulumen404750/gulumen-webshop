import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import {
  createAuctionListingDraft,
  listAuctionListingDrafts,
} from '@/lib/auction-listing-draft'
import { isDbConfigured } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ drafts: [] })
  const drafts = await listAuctionListingDrafts(userId)
  return NextResponse.json({ drafts })
}

export async function POST(request: Request) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })
  }
  const draft = await createAuctionListingDraft(userId)
  return NextResponse.json({ draft: { id: draft.id, updatedAt: draft.updatedAt } })
}