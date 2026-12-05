import { NextResponse } from 'next/server'
import { assertCronAuthorized } from '@/lib/cron-auth'
import { runScheduledGulumenAiBackups } from '@/lib/gulumen-ai/backup-orchestrator'
import { recordStorageSnapshotIfDue } from '@/lib/gulumen-ai/storage-metrics'
import { runCronTaskWithRetries } from '@/lib/gulumen-ai/cron-task-runner'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Napi inkrementális + vasárnapi teljes mentés, integritás + visszaállítási teszt (CRON_SECRET). */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied

  const run = await runCronTaskWithRetries('gulumen-ai-backup', async () => {
    await recordStorageSnapshotIfDue(0)
    return runScheduledGulumenAiBackups()
  })
  if (!run.ok) {
    return NextResponse.json({ ok: false, error: run.error, attempts: run.attempts }, { status: 500 })
  }
  return NextResponse.json({ ok: true, attempts: run.attempts, ...run.result })
}

export async function POST(request: Request) {
  return GET(request)
}