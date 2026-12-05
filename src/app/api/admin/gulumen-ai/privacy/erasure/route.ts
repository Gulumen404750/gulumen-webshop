import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { applyLearningDataErasureForUser } from '@/lib/gulumen-ai/learning-image-store'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  let body: { userId?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }
  const userId = typeof body.userId === 'string' ? body.userId.trim() : ''
  if (!userId) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const result = await applyLearningDataErasureForUser(userId)
  return NextResponse.json({ ok: true, ...result })
}