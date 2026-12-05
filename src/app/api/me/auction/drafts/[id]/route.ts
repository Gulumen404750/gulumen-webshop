import { NextResponse } from 'next/server'
import { getSession, resolveSessionUserId } from '@/lib/auth'
import {
  deleteAuctionListingDraft,
  getAuctionListingDraftForUser,
  updateAuctionListingDraft,
  type AuctionListingDraftPayload,
} from '@/lib/auction-listing-draft'
import { isDbConfigured } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

type Ctx = { params: { id: string } }

export async function GET(request: Request, { params }: Ctx) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })
  const row = await getAuctionListingDraftForUser(userId, params.id)
  if (!row) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json({
    draft: {
      id: row.id,
      lastStep: row.lastStep,
      updatedAt: row.updatedAt,
      payload: row.payload,
    },
  })
}

export async function PATCH(request: Request, { params }: Ctx) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!isDbConfigured()) return NextResponse.json({ error: 'db_not_configured' }, { status: 503 })

  let body: { payload?: unknown; lastStep?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const updated = await updateAuctionListingDraft(userId, params.id, {
    payload: body.payload as AuctionListingDraftPayload | undefined,
    lastStep: typeof body.lastStep === 'number' ? body.lastStep : undefined,
  })
  if (!updated) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json({
    ok: true,
    draft: {
      id: updated.id,
      lastStep: updated.lastStep,
      updatedAt: updated.updatedAt,
      completionPercent: updated.completionPercent,
      imageCount: updated.imageCount,
    },
  })
}

export async function DELETE(request: Request, { params }: Ctx) {
  const session = await getSession(request)
  if (!session) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const userId = await resolveSessionUserId(session)
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const ok = await deleteAuctionListingDraft(userId, params.id)
  if (!ok) return NextResponse.json({ error: 'not_found' }, { status: 404 })
  return NextResponse.json({ ok: true })
}