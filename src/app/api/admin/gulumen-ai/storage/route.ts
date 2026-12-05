import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import {
  measureGulumenAiStorage,
  recordStorageSnapshotIfDue,
  getStorageGrowthStats,
} from '@/lib/gulumen-ai/storage-metrics'
import { listKnowledgeBackups } from '@/lib/gulumen-ai/backup-storage'
import { createVersionedKnowledgeBackup } from '@/lib/gulumen-ai/backup-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  try {
    await recordStorageSnapshotIfDue()
    const [current, growth, backups] = await Promise.all([
      measureGulumenAiStorage(),
      getStorageGrowthStats(),
      listKnowledgeBackups(15),
    ])
    return NextResponse.json({
      current,
      growth,
      backups: backups.map((b) => ({
        ...b,
        byteSize: Number(b.byteSize),
        createdAt: b.createdAt.toISOString(),
      })),
    })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'storage_measure_failed'
    return NextResponse.json({ error: msg }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  let body: { action?: string }
  try {
    body = await request.json()
  } catch {
    body = {}
  }

  if (body.action === 'backup') {
    const result = await createVersionedKnowledgeBackup()
    if (!result) return NextResponse.json({ error: 'backup_failed' }, { status: 503 })
    await recordStorageSnapshotIfDue(0)
    return NextResponse.json({ ok: true, backup: result })
  }

  if (body.action === 'snapshot') {
    const snap = await recordStorageSnapshotIfDue(0)
    return NextResponse.json({ ok: true, snapshotId: snap?.id })
  }

  return NextResponse.json({ error: 'unknown_action' }, { status: 400 })
}