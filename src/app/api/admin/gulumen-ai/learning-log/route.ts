import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { listLearningLogs } from '@/lib/gulumen-ai/knowledge'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const logs = await listLearningLogs(80)
  return NextResponse.json({ logs })
}