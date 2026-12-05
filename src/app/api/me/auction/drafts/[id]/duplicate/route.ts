import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import { duplicateAuctionListingDraft } from '@/lib/auction-listing-draft'
import { isDbConfigured } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

type Ctx = { params: { id: string } }

export async function POST(request: Request, { params }: Ctx) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })
  const row = await duplicateAuctionListingDraft(userId, params.id)
  if (!row) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json({ draft: { id: row.id, updatedAt: row.updatedAt } })
}