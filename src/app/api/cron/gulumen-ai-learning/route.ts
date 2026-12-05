import { NextResponse } from 'next/server'
import { assertCronAuthorized } from '@/lib/cron-auth'
import { syncCatalogToKnowledge } from '@/lib/gulumen-ai/catalog-sync'
import { isGulumenOwnedLearningLive } from '@/lib/gulumen-ai/training-consent'
import { recordStorageSnapshotIfDue } from '@/lib/gulumen-ai/storage-metrics'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Napi katalógus → tudásbázis szinkron (tulajdonosi tanulás) + tárhely pillanatkép (CRON_SECRET). */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied

  const ownedLive = isGulumenOwnedLearningLive()
  const catalog = ownedLive ? await syncCatalogToKnowledge() : { skipped: true, reason: 'owned_learning_off' }
  const snapshot = await recordStorageSnapshotIfDue(3600_000)
  return NextResponse.json({ ok: true, ownedLearningLive: ownedLive, catalog, snapshotRecorded: Boolean(snapshot) })
}

export async function POST(request: Request) {
  return GET(request)
}