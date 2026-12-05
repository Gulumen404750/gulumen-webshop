import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { exportKnowledgeBackup, importKnowledgeBackup } from '@/lib/gulumen-ai/export-knowledge'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const data = await exportKnowledgeBackup()
  if (!data) return NextResponse.json({ error: 'no_db' }, { status: 503 })
  return NextResponse.json(data)
}

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const result = await importKnowledgeBackup(body as { entries?: unknown[]; chunks?: unknown[] }, { merge: true })
  return NextResponse.json({ ok: true, ...result })
}