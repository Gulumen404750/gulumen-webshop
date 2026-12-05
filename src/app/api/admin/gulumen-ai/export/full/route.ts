import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { createFullExportJob, listExportJobs } from '@/lib/gulumen-ai/export-sovereign'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const jobs = await listExportJobs(15)
  return NextResponse.json({ jobs })
}

export async function POST() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const job = await createFullExportJob()
  if (!job) return NextResponse.json({ error: 'export_failed' }, { status: 503 })
  return NextResponse.json({ ok: true, ...job })
}