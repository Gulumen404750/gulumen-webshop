import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getAdminAiTrainingConsentStats } from '@/lib/gulumen-ai/training-consent'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const stats = await getAdminAiTrainingConsentStats()
  if (!stats) return NextResponse.json({ error: 'no_db' }, { status: 503 })
  return NextResponse.json(stats)
}