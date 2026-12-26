import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import {
  deleteKnowledgeEntry,
  setKnowledgeEntryStatus,
  KNOWLEDGE_STATUS,
} from '@/lib/gulumen-ai/knowledge'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Ctx) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const { id } = await params
  let body: { action?: string; note?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const action = body.action ?? 'approve'
  if (action === 'archive') {
    const entry = await deleteKnowledgeEntry(id, gate.actor.id)
    return NextResponse.json({ entry })
  }

  const status =
    action === 'reject'
      ? KNOWLEDGE_STATUS.rejected
      : action === 'approve'
        ? KNOWLEDGE_STATUS.approved
        : KNOWLEDGE_STATUS.pendingReview

  const entry = await setKnowledgeEntryStatus({
    id,
    status,
    actorUserId: gate.actor.id,
    note: body.note,
  })
  return NextResponse.json({ entry })
}