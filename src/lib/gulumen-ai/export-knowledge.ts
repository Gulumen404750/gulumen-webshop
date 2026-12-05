import { prisma, isDbConfigured } from '@/lib/prisma'

export async function exportKnowledgeBackup() {
  return exportRetainableKnowledge()
}

async function filterEntriesWithKnownTrainingConsent<T extends { createdByUserId: string | null }>(
  entries: T[]
): Promise<T[]> {
  const { userMayContributeToAiTraining } = await import('@/lib/gulumen-ai/training-consent')
  const out: T[] = []
  for (const e of entries) {
    if (!e.createdByUserId) {
      out.push(e)
      continue
    }
    if (await userMayContributeToAiTraining(e.createdByUserId)) out.push(e)
  }
  return out
}

/** Jóváhagyott + moderálásra váró tanulási anyag – képek csak URL meta, bináris nélkül. */
export async function exportRetainableKnowledge() {
  if (!isDbConfigured()) return null
  const [rawEntries, chunks, documents, logs, backups] = await Promise.all([
    prisma.gulumenAiKnowledgeEntry.findMany({
      where: { status: { in: ['approved', 'pending_review'] } },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.gulumenAiKnowledgeChunk.findMany({
      where: { entry: { status: { in: ['approved', 'pending_review'] } } },
      orderBy: { entryId: 'asc' },
    }),
    prisma.gulumenAiKnowledgeDocument.findMany({ orderBy: { createdAt: 'asc' } }),
    prisma.gulumenAiLearningLog.findMany({ orderBy: { createdAt: 'asc' }, take: 10_000 }),
    prisma.gulumenAiKnowledgeBackup.findMany({ orderBy: { version: 'desc' }, take: 50 }),
  ])
  const entries = await filterEntriesWithKnownTrainingConsent(rawEntries)
  const entryIds = new Set(entries.map((e) => e.id))
  const filteredChunks = chunks.filter((c) => entryIds.has(c.entryId))
  return {
    exportedAt: new Date().toISOString(),
    format: 'gulumen-ai-retainable-export-v2',
    policy:
      'Gyors export: szöveg + imageUrls/fingerprint/learningImageIds. Teljes offline export: GulumenAiLearningImage binárisok külön job részekben (dedupe).',
    entries,
    chunks: filteredChunks,
    documents,
    logs,
    backupManifest: backups.map((b) => ({
      version: b.version,
      sha256: b.sha256,
      byteSize: Number(b.byteSize),
      storageKind: b.storageKind,
      storagePath: b.storagePath,
      createdAt: b.createdAt.toISOString(),
    })),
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