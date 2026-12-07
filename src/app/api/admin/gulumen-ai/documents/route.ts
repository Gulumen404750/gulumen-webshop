import { NextResponse } from 'next/server'
import { requireAdminPermission } from '@/lib/admin-auth'
import { parseKnowledgeUpload } from '@/lib/gulumen-ai/document-parse'
import { prisma, isDbConfigured } from '@/lib/prisma'
import {
  createKnowledgeEntry,
  KNOWLEDGE_KIND,
  KNOWLEDGE_SOURCE,
  KNOWLEDGE_STATUS,
} from '@/lib/gulumen-ai/knowledge'
import { analyzeListingFromImages } from '@/lib/auction-listing-vision'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

const MAX_BYTES = 12 * 1024 * 1024

export async function POST(request: Request) {
  const gate = await requireAdminPermission('settings:write')
  if (!gate.ok) return gate.response
  if (!isDbConfigured()) return NextResponse.json({ error: 'no_db' }, { status: 503 })

  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'missing_file' }, { status: 400 })
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'file_too_large' }, { status: 400 })

  const buf = Buffer.from(await file.arrayBuffer())
  try {
    const parsed = await parseKnowledgeUpload(file.name, file.type || 'application/octet-stream', buf)
    const existing = await prisma.gulumenAiKnowledgeDocument.findUnique({ where: { sha256: parsed.sha256 } })
    if (existing?.entryId) {
      return NextResponse.json({ ok: true, duplicate: true, entryId: existing.entryId })
    }

    const doc = await prisma.gulumenAiKnowledgeDocument.create({
      data: {
        filename: file.name,
        mimeType: file.type || 'application/octet-stream',
        byteSize: file.size,
        sha256: parsed.sha256,
        status: 'parsed',
        createdByUserId: gate.actor.id,
      },
    })

    let visionNote = ''
    if (parsed.structured?.image && form.get('analyzeImage') === '1') {
      const url = form.get('imageUrl')
      if (typeof url === 'string' && url.trim()) {
        const analyzed = await analyzeListingFromImages([url.trim()])
        if (analyzed.ok) visionNote = `\n\nVision elemzés:\n${JSON.stringify(analyzed.suggestion, null, 2)}`
      }
    }

    const entry = await createKnowledgeEntry({
      kind: KNOWLEDGE_KIND.document,
      status: KNOWLEDGE_STATUS.pendingReview,
      title: `Dokumentum: ${file.name}`,
      body: `${parsed.text}${visionNote}`.slice(0, 120_000),
      source: KNOWLEDGE_SOURCE.documentUpload,
      createdByUserId: gate.actor.id,
      metadata: {
        scopes: ['global', 'chat', 'vision'],
        documentId: doc.id,
        sha256: parsed.sha256,
        structuredPreview: parsed.structured,
      },
    })

    await prisma.gulumenAiKnowledgeDocument.update({
      where: { id: doc.id },
      data: { entryId: entry.id },
    })

    return NextResponse.json({ ok: true, entry, document: doc })
  } catch (e) {
    const code = e instanceof Error ? e.message : 'parse_failed'
    return NextResponse.json({ error: code }, { status: 400 })
  }
}