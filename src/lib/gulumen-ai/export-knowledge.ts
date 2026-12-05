import { prisma, isDbConfigured } from '@/lib/prisma'

export async function exportKnowledgeBackup() {
  if (!isDbConfigured()) return null
  const [entries, chunks, documents, logs] = await Promise.all([
    prisma.gulumenAiKnowledgeEntry.findMany({ orderBy: { createdAt: 'asc' } }),
    prisma.gulumenAiKnowledgeChunk.findMany({ orderBy: { entryId: 'asc' } }),
    prisma.gulumenAiKnowledgeDocument.findMany({ orderBy: { createdAt: 'asc' } }),
    prisma.gulumenAiLearningLog.findMany({ orderBy: { createdAt: 'asc' }, take: 5000 }),
  ])
  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    entries,
    chunks,
    documents,
    logs,
  }
}

export async function importKnowledgeBackup(
  payload: {
    entries?: unknown[]
    chunks?: unknown[]
  },
  opts?: { merge?: boolean }
) {
  if (!isDbConfigured()) throw new Error('no_db')
  if (!opts?.merge) {
    await prisma.gulumenAiKnowledgeChunk.deleteMany({})
    await prisma.gulumenAiKnowledgeEntry.deleteMany({})
  }
  let imported = 0
  for (const raw of payload.entries ?? []) {
    const e = raw as Record<string, unknown>
    const id = String(e.id ?? '')
    const body = String(e.body ?? '')
    if (!id || !body) continue
    const data = {
      kind: String(e.kind ?? 'fact'),
      status: String(e.status ?? 'approved'),
      title: e.title != null ? String(e.title) : null,
      body,
      locale: e.locale != null ? String(e.locale) : null,
      source: String(e.source ?? 'import'),
      version: Number(e.version ?? 1),
      contentHash: e.contentHash != null ? String(e.contentHash) : null,
      metadata: e.metadata as object | undefined,
    }
    await prisma.gulumenAiKnowledgeEntry.upsert({
      where: { id },
      create: { id, ...data },
      update: data,
    })
    imported++
  }
  for (const raw of payload.chunks ?? []) {
    const c = raw as Record<string, unknown>
    const id = String(c.id ?? '')
    const entryId = String(c.entryId ?? '')
    const content = String(c.content ?? '')
    if (!id || !entryId || !content) continue
    await prisma.gulumenAiKnowledgeChunk.upsert({
      where: { id },
      create: {
        id,
        entryId,
        chunkIndex: Number(c.chunkIndex ?? 0),
        content,
        contentHash: String(c.contentHash ?? content.slice(0, 32)),
        embedding: c.embedding as object | undefined,
      },
      update: {
        content,
        contentHash: String(c.contentHash ?? content.slice(0, 32)),
        embedding: c.embedding as object | undefined,
      },
    })
  }
  return { imported }
}