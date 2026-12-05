import { NextResponse } from 'next/server'
import { assertCronAuthorized } from '@/lib/cron-auth'
import { runScheduledGulumenAiBackups } from '@/lib/gulumen-ai/backup-orchestrator'
import { recordStorageSnapshotIfDue } from '@/lib/gulumen-ai/storage-metrics'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Napi inkrementális + vasárnapi teljes mentés, integritás + visszaállítási teszt (CRON_SECRET). */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied

  await recordStorageSnapshotIfDue(0)
  const result = await runScheduledGulumenAiBackups()
  return NextResponse.json({ ok: true, ...result })
}

export async function POST(request: Request) {
  return GET(request)
}