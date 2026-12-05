import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getGulumenAiLearningMetrics } from '@/lib/gulumen-ai/metrics'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const metrics = await getGulumenAiLearningMetrics()
  return NextResponse.json(metrics)
}