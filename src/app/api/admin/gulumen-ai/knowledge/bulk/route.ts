import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { bulkSetKnowledgeStatus } from '@/lib/gulumen-ai/experience'
import { KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'

export const dynamic = 'force-dynamic'

export async function PATCH(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  let body: { ids?: unknown; action?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === 'string') : []
  if (!ids.length) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const action = body.action ?? 'approve'
  const status =
    action === 'reject'
      ? KNOWLEDGE_STATUS.rejected
      : action === 'archive'
        ? KNOWLEDGE_STATUS.archived
        : KNOWLEDGE_STATUS.approved

  const updated = await bulkSetKnowledgeStatus({
    ids,
    status,
    actorUserId: gate.actor.id,
  })
  return NextResponse.json({ ok: true, count: updated.length })
}