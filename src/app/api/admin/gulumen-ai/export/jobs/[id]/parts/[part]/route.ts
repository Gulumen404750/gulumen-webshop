import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { getExportJobPart } from '@/lib/gulumen-ai/export-sovereign'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ id: string; part: string }> }

export async function GET(_request: Request, { params }: Ctx) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response

  const { id, part: partParam } = await params
  const partIndex = parseInt(partParam, 10)
  if (!Number.isFinite(partIndex)) return NextResponse.json({ error: 'validation' }, { status: 400 })

  const part = await getExportJobPart(id, partIndex)
  if (!part) return NextResponse.json({ error: 'not_found' }, { status: 404 })

  return new NextResponse(new Uint8Array(part.data), {
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${part.filename}"`,
    },
  })
}