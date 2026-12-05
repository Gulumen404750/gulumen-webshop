import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { syncCatalogToKnowledge } from '@/lib/gulumen-ai/catalog-sync'

export const dynamic = 'force-dynamic'

export async function POST() {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  const result = await syncCatalogToKnowledge()
  return NextResponse.json({ ok: true, ...result })
}