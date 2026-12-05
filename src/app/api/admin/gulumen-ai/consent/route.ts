import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import {
  getAdminAiTrainingConsentStats,
  setAiUserTrainingCollectionPaused,
} from '@/lib/gulumen-ai/training-consent'

export const dynamic = 'force-dynamic'

export async function GET() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const stats = await getAdminAiTrainingConsentStats()
  if (!stats) return NextResponse.json({ error: 'no_db' }, { status: 503 })
  return NextResponse.json(stats)
}

/** Azonnali felhasználói tanulási gyűjtés szüneteltetés (env kapcsoló változatlan marad). */
export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  let body: { pause?: boolean }
  try {
    body = (await request.json()) as { pause?: boolean }
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  if (typeof body.pause !== 'boolean') {
    return NextResponse.json({ error: 'pause_boolean_required' }, { status: 400 })
  }
  await setAiUserTrainingCollectionPaused(body.pause)
  const stats = await getAdminAiTrainingConsentStats()
  return NextResponse.json({ ok: true, stats })
}