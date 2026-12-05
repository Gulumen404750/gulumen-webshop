import { NextResponse } from 'next/server'
import { assertCronAuthorized } from '@/lib/cron-auth'
import { syncCatalogToKnowledge } from '@/lib/gulumen-ai/catalog-sync'
import { syncOwnedCatalogProductImages } from '@/lib/gulumen-ai/owned-catalog-images'
import { isGulumenOwnedLearningLive } from '@/lib/gulumen-ai/training-consent'
import { recordStorageSnapshotIfDue } from '@/lib/gulumen-ai/storage-metrics'
import { runCronTaskWithRetries } from '@/lib/gulumen-ai/cron-task-runner'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Napi katalógus → tudásbázis szinkron (tulajdonosi tanulás) + tárhely pillanatkép (CRON_SECRET). */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied

  const ownedLive = isGulumenOwnedLearningLive()
  const run = await runCronTaskWithRetries('gulumen-ai-learning', async () => {
    if (!ownedLive) return { skipped: true, reason: 'owned_learning_off' }
    const catalog = await syncCatalogToKnowledge()
    const images = await syncOwnedCatalogProductImages()
    const snapshot = await recordStorageSnapshotIfDue(3600_000)
    return { catalog, images, snapshotRecorded: Boolean(snapshot) }
  })
  if (!run.ok) {
    return NextResponse.json({ ok: false, error: run.error, attempts: run.attempts }, { status: 500 })
  }
  return NextResponse.json({ ok: true, ownedLearningLive: ownedLive, attempts: run.attempts, ...run.result })
}

export async function POST(request: Request) {
  return GET(request)
}