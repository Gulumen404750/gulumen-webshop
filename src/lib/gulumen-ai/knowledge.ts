import { prisma, isDbConfigured } from '@/lib/prisma'

export const KNOWLEDGE_KIND = {
  instruction: 'instruction',
  fact: 'fact',
  visionExample: 'vision_example',
  qaFix: 'qa_fix',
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
} as const

const MAX_CHAT_KNOWLEDGE_CHARS = 6000
const MAX_VISION_KNOWLEDGE_CHARS = 4000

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
}): Promise<string> {
  if (!isDbConfigured()) return ''
  const scopes = params.scopes ?? ['global', 'chat']
  const rows = await prisma.gulumenAiKnowledgeEntry.findMany({
    where: {
      status: KNOWLEDGE_STATUS.approved,
      kind: { in: [KNOWLEDGE_KIND.instruction, KNOWLEDGE_KIND.fact, KNOWLEDGE_KIND.qaFix] },
    },
    orderBy: { updatedAt: 'desc' },
    take: 80,
  })

  const filtered = rows.filter((r) => {
    const meta = (r.metadata ?? {}) as { scopes?: string[] }
    const entryScopes = meta.scopes ?? ['global']
    if (!entryScopes.some((s) => scopes.includes(s))) return false
    if (r.locale && params.locale && r.locale !== params.locale) return false
    return true
  })

  let block = ''
  for (const row of filtered) {
    const piece = row.title ? `### ${row.title}\n${row.body}` : row.body
    if (block.length + piece.length + 2 > MAX_CHAT_KNOWLEDGE_CHARS) break
    block += `${piece.trim()}\n\n`
  }
  if (!block.trim()) return ''
  return `JÓVÁHAGYOTT GULUMEN TUDÁSBÁZIS (kötelező betartani, ne ellentmondj neki):\n${block.trim()}`
}

export async function getApprovedVisionKnowledgeBlock(hints: {
  sellerHint?: string
  brand?: string
  title?: string
}): Promise<string> {
  if (!isDbConfigured()) return ''
  const needles = [hints.brand, hints.title, hints.sellerHint]
    .map((s) => s?.toLowerCase().trim())
    .filter(Boolean) as string[]

  const rows = await prisma.gulumenAiKnowledgeEntry.findMany({
    where: {
      status: KNOWLEDGE_STATUS.approved,
      kind: KNOWLEDGE_KIND.visionExample,
    },
    orderBy: { updatedAt: 'desc' },
    take: 40,
  })

  const matched =
    needles.length === 0
      ? rows.slice(0, 8)
      : rows.filter((r) => {
          const meta = (r.metadata ?? {}) as { brand?: string; keywords?: string[] }
          const hay = [
            r.title ?? '',
            r.body,
            meta.brand ?? '',
            ...(meta.keywords ?? []),
          ]
            .join(' ')
            .toLowerCase()
          return needles.some((n) => hay.includes(n))
        })

  let block = ''
  for (const row of matched.slice(0, 12)) {
    const piece = row.title ? `[${row.title}]\n${row.body}` : row.body
    if (block.length + piece.length + 2 > MAX_VISION_KNOWLEDGE_CHARS) break
    block += `${piece.trim()}\n\n`
  }
  if (!block.trim()) return ''
  return `JÓVÁHAGYOTT KORÁBBI FELISMERÉSI PÉLDÁK (elsőbbség, ha releváns – ne találj ki ellentmondó adatot):\n${block.trim()}`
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