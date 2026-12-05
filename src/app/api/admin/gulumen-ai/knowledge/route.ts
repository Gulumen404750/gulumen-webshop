import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import {
  createKnowledgeEntry,
  listKnowledgeEntries,
  KNOWLEDGE_KIND,
  KNOWLEDGE_SOURCE,
  KNOWLEDGE_STATUS,
} from '@/lib/gulumen-ai/knowledge'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const url = new URL(request.url)
  const status = url.searchParams.get('status') ?? undefined
  const kind = url.searchParams.get('kind') ?? undefined
  const entries = await listKnowledgeEntries({ status, kind, limit: 80 })
  return NextResponse.json({ entries })
}

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  let body: {
    kind?: string
    title?: string
    body?: string
    locale?: string
    approveImmediately?: boolean
    metadata?: Record<string, unknown>
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const text = String(body.body ?? '').trim()
  if (text.length < 4) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const kind = body.kind ?? KNOWLEDGE_KIND.instruction
  const status = body.approveImmediately ? KNOWLEDGE_STATUS.approved : KNOWLEDGE_STATUS.pendingReview

  const entry = await createKnowledgeEntry({
    kind,
    status,
    title: body.title?.trim() || undefined,
    body: text,
    locale: body.locale,
    metadata: { scopes: ['global', 'chat', 'vision', 'auction'], ...(body.metadata ?? {}) },
    source: KNOWLEDGE_SOURCE.adminManual,
    createdByUserId: gate.actor.id,
  })
  return NextResponse.json({ entry }, { status: 201 })
}