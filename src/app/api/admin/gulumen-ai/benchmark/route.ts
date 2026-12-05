import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { runGulumenAiBenchmarkSuite, getLatestBenchmarkSummary } from '@/lib/gulumen-ai/benchmark'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const latest = await getLatestBenchmarkSummary()
  return NextResponse.json({ latest })
}

export async function POST() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const summary = await runGulumenAiBenchmarkSuite()
  if (!summary) return NextResponse.json({ error: 'no_db' }, { status: 503 })
  return NextResponse.json({ ok: true, summary })
}