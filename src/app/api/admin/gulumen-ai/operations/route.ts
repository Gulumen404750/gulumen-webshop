import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getGulumenAiOperationsDashboard } from '@/lib/gulumen-ai/operations-dashboard'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const data = await getGulumenAiOperationsDashboard()
  if (!data) return NextResponse.json({ error: 'no_db' }, { status: 503 })
  return NextResponse.json(data)
}