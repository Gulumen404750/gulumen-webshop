import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { cleanupE2eTestUsers } from '@/lib/maintenance/cleanup-test-users'

export const dynamic = 'force-dynamic'

/** Törli a `e2e-*@test.local` automatizált tesztfiókokat. Valódi felhasználók érintetlenek. */
export async function POST(request: Request) {
  const gate = await requireAdminPermission('users:write')
  if (!gate.ok) return gate.response

  let dryRun = false
  try {
    const body = (await request.json()) as { dryRun?: boolean }
    dryRun = body.dryRun === true
  } catch {
    /* default dryRun false only when body empty - require explicit for safety */
    dryRun = true
  }

  try {
    const result = await cleanupE2eTestUsers({ dryRun })
    return NextResponse.json({ ok: true, dryRun, ...result })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'cleanup_failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}