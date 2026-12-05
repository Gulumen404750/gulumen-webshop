import { NextResponse } from 'next/server'
import { assertCronAuthorized } from '@/lib/cron-auth'
import { createVersionedKnowledgeBackup } from '@/lib/gulumen-ai/backup-storage'
import { recordStorageSnapshotIfDue } from '@/lib/gulumen-ai/storage-metrics'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Napi AI tudás mentés + tárhely pillanatkép (CRON_SECRET). */
export async function GET(request: Request) {
  const denied = assertCronAuthorized(request)
  if (denied) return denied

  await recordStorageSnapshotIfDue(0)
  const backup = await createVersionedKnowledgeBackup()
  return NextResponse.json({ ok: true, backup })
}

export async function POST(request: Request) {
  return GET(request)
}