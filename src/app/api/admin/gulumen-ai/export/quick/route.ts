import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { buildQuickExport } from '@/lib/gulumen-ai/export-sovereign'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const payload = await buildQuickExport()
  if (!payload) return NextResponse.json({ error: 'no_db' }, { status: 503 })
  return NextResponse.json(payload)
}