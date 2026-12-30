import { prisma, isDbConfigured } from '@/lib/prisma'

export const KNOWLEDGE_KIND = {
  instruction: 'instruction',
  fact: 'fact',
  visionExample: 'vision_example',
  qaFix: 'qa_fix',
  catalogProduct: 'catalog_product',
  document: 'document',
} as const

export const KNOWLEDGE_STATUS = {
  pendingReview: 'pending_review',
  approved: 'approved',
  rejected: 'rejected',
  archived: 'archived',
} as const

export const KNOWLEDGE_SOURCE = {
  adminManual: 'admin_manual',
  sellerCorrection: 'seller_correction',
  adminTest: 'admin_test',
  catalogSync: 'catalog_sync',
  documentUpload: 'document_upload',
  visionAutoSuccess: 'vision_auto_success',
  visionAutoFailed: 'vision_auto_failed',
  visionConfirmed: 'vision_confirmed',
  ownerTraining: 'owner_training',
} as const

const MAX_CHAT_KNOWLEDGE_CHARS = 4500
const MAX_VISION_KNOWLEDGE_CHARS = 3500

async function appendLearningLog(input: {
  action: string
  entryId?: string
  actorUserId?: string
  snapshot?: unknown
  note?: string
}) {
  if (!isDbConfigured()) return
  await prisma.gulumenAiLearningLog.create({
    data: {
      action: input.action,
      entryId: input.entryId ?? null,
      actorUserId: input.actorUserId ?? null,
      snapshot: input.snapshot as object | undefined,
      note: input.note ?? null,
    },
  })
}

export async function getApprovedKnowledgeForAssistant(params: {
  locale?: string
  scopes?: string[]
  query?: string
  includeCatalogProducts?: boolean
}): Promise<string> {
  const { searchApprovedKnowledgeRag, formatRagHitsForPrompt } = await import('@/lib/gulumen-ai/rag')
  const { embedTextOpenAi } = await import('@/lib/gulumen-ai/embeddings')
  const q =
    params.query?.trim() ||
    `gulumen webshop outlet aukció ${params.locale ?? 'hu'} segítség szállítás`
  const embedding = await embedTextOpenAi(q)
  const hits = await searchApprovedKnowledgeRag({
    query: q,
    queryEmbedding: embedding,
    kinds: [
      KNOWLEDGE_KIND.instruction,
      KNOWLEDGE_KIND.fact,
      KNOWLEDGE_KIND.qaFix,
      ...(params.includeCatalogProducts !== false ? [KNOWLEDGE_KIND.catalogProduct] : []),
    ],
    maxChars: MAX_CHAT_KNOWLEDGE_CHARS,
  })
  return formatRagHitsForPrompt(
    hits,
    'JÓVÁHAGYOTT GULUMEN TUDÁSBÁZIS (RAG – csak releváns részletek; ne ellentmondj, ne találj ki):'
  )
}

export async function getApprovedVisionKnowledgeBlock(hints: {
  sellerHint?: string
  brand?: string
  title?: string
}): Promise<string> {
  const { searchApprovedKnowledgeRag, formatRagHitsForPrompt } = await import('@/lib/gulumen-ai/rag')
  const { embedTextOpenAi } = await import('@/lib/gulumen-ai/embeddings')
  const q = [hints.brand, hints.title, hints.sellerHint, 'termék felismerés márka méret szín anyag']
    .filter(Boolean)
    .join(' ')
  const embedding = await embedTextOpenAi(q)
  const hits = await searchApprovedKnowledgeRag({
    query: q,
    queryEmbedding: embedding,
    kinds: [KNOWLEDGE_KIND.visionExample],
    maxChars: MAX_VISION_KNOWLEDGE_CHARS,
  })
  return formatRagHitsForPrompt(
    hits,
    'JÓVÁHAGYOTT FELISMERÉSI PÉLDÁK (RAG – ne találj ki ellentmondó adatot):'
  )
}

export async function createKnowledgeEntry(input: {
  kind: string
  status: string
  title?: string
  body: string
  locale?: string
  metadata?: Record<string, unknown>
  source: string
  createdByUserId?: string
  parentId?: string
}) {
  if (!isDbConfigured()) throw new Error('no_db')
  const entry = await prisma.gulumenAiKnowledgeEntry.create({
    data: {
      kind: input.kind,
      status: input.status,
      title: input.title ?? null,
      body: input.body,
      locale: input.locale ?? null,
      metadata: (input.metadata ?? undefined) as import('@prisma/client').Prisma.InputJsonValue | undefined,
      source: input.source,
      createdByUserId: input.createdByUserId ?? null,
      parentId: input.parentId ?? null,
      approvedAt: input.status === KNOWLEDGE_STATUS.approved ? new Date() : null,
      approvedByUserId: input.status === KNOWLEDGE_STATUS.approved ? input.createdByUserId ?? null : null,
    },
  })
  await appendLearningLog({
    action: 'created',
    entryId: entry.id,
    actorUserId: input.createdByUserId,
    snapshot: { kind: entry.kind, status: entry.status, title: entry.title },
  })
  if (input.status === KNOWLEDGE_STATUS.approved) {
    const { reindexKnowledgeEntry } = await import('@/lib/gulumen-ai/chunk-index')
    await reindexKnowledgeEntry(entry.id)
    const { ensureLearningImagesArchivedForEntry } = await import('@/lib/gulumen-ai/learning-image-store')
    await ensureLearningImagesArchivedForEntry(entry.id, { uploaderUserId: input.createdByUserId ?? undefined })
  }
  return entry
}

export async function setKnowledgeEntryStatus(input: {
  id: string
  status: string
  actorUserId?: string
  note?: string
}) {
  if (!isDbConfigured()) throw new Error('no_db')
  const prev = await prisma.gulumenAiKnowledgeEntry.findUnique({ where: { id: input.id } })
  if (!prev) throw new Error('not_found')

  const entry = await prisma.gulumenAiKnowledgeEntry.update({
    where: { id: input.id },
    data: {
      status: input.status,
      approvedAt: input.status === KNOWLEDGE_STATUS.approved ? new Date() : prev.approvedAt,
      approvedByUserId:
        input.status === KNOWLEDGE_STATUS.approved ? input.actorUserId ?? null : prev.approvedByUserId,
      version: input.status === KNOWLEDGE_STATUS.approved ? prev.version + 1 : prev.version,
    },
  })
  await appendLearningLog({
    action: input.status === KNOWLEDGE_STATUS.approved ? 'approved' : input.status === KNOWLEDGE_STATUS.rejected ? 'rejected' : 'status_change',
    entryId: entry.id,
    actorUserId: input.actorUserId,
    note: input.note,
    snapshot: { from: prev.status, to: input.status },
  })
  const { reindexKnowledgeEntry } = await import('@/lib/gulumen-ai/chunk-index')
  if (input.status === KNOWLEDGE_STATUS.approved) {
    if (prev.createdByUserId && prev.kind === KNOWLEDGE_KIND.visionExample) {
      const { userMayContributeToAiTraining } = await import('@/lib/gulumen-ai/training-consent')
      if (!(await userMayContributeToAiTraining(prev.createdByUserId))) {
        throw new Error('training_consent_required')
      }
    }
    await reindexKnowledgeEntry(entry.id)
    const { ensureLearningImagesArchivedForEntry } = await import('@/lib/gulumen-ai/learning-image-store')
    await ensureLearningImagesArchivedForEntry(entry.id, { uploaderUserId: input.actorUserId ?? prev.createdByUserId ?? undefined })
  } else if (input.status === KNOWLEDGE_STATUS.archived || input.status === KNOWLEDGE_STATUS.rejected) {
    await prisma.gulumenAiKnowledgeChunk.deleteMany({ where: { entryId: entry.id } })
  }
  return entry
}

export async function listKnowledgeEntries(params: {
  status?: string
  kind?: string
  limit?: number
}) {
  if (!isDbConfigured()) return []
  return prisma.gulumenAiKnowledgeEntry.findMany({
    where: {
      status: params.status,
      kind: params.kind,
    },
    orderBy: { createdAt: 'desc' },
    take: Math.min(params.limit ?? 50, 100),
  })
}

export async function listLearningLogs(limit = 50) {
  if (!isDbConfigured()) return []
  return prisma.gulumenAiLearningLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 100),
  })
}

export async function deleteKnowledgeEntry(id: string, actorUserId?: string) {
  if (!isDbConfigured()) throw new Error('no_db')
  const entry = await prisma.gulumenAiKnowledgeEntry.update({
    where: { id },
    data: { status: KNOWLEDGE_STATUS.archived },
  })
  await appendLearningLog({
    action: 'archived',
    entryId: id,
    actorUserId,
    snapshot: { title: entry.title },
  })
  return entry
}