import { createHash } from 'crypto'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'
import { embedTextOpenAi } from '@/lib/gulumen-ai/embeddings'

const CHUNK_SIZE = 900
const CHUNK_OVERLAP = 120

export function hashContent(text: string): string {
  return createHash('sha256').update(text).digest('hex')
}

export function splitTextIntoChunks(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim()
  if (!normalized) return []
  if (normalized.length <= CHUNK_SIZE) return [normalized]
  const chunks: string[] = []
  let start = 0
  while (start < normalized.length) {
    const end = Math.min(start + CHUNK_SIZE, normalized.length)
    chunks.push(normalized.slice(start, end))
    if (end >= normalized.length) break
    start = end - CHUNK_OVERLAP
  }
  return chunks
}

export async function reindexKnowledgeEntry(entryId: string) {
  if (!isDbConfigured()) return
  const entry = await prisma.gulumenAiKnowledgeEntry.findUnique({ where: { id: entryId } })
  if (!entry || entry.status !== KNOWLEDGE_STATUS.approved) {
    await prisma.gulumenAiKnowledgeChunk.deleteMany({ where: { entryId } })
    return
  }

  const fullBody = [entry.title, entry.body].filter(Boolean).join('\n\n')
  const parts = splitTextIntoChunks(fullBody)
  const entryHash = hashContent(fullBody)

  await prisma.gulumenAiKnowledgeEntry.update({
    where: { id: entryId },
    data: { contentHash: entryHash },
  })

  const existing = await prisma.gulumenAiKnowledgeChunk.findMany({
    where: { entryId },
    orderBy: { chunkIndex: 'asc' },
  })
  const same =
    existing.length === parts.length &&
    existing.every((c, i) => c.contentHash === hashContent(parts[i] ?? ''))
  if (same) return

  await prisma.gulumenAiKnowledgeChunk.deleteMany({ where: { entryId } })

  for (let i = 0; i < parts.length; i++) {
    const content = parts[i]!
    const embedding = await embedTextOpenAi(content)
    await prisma.gulumenAiKnowledgeChunk.create({
      data: {
        entryId,
        chunkIndex: i,
        content,
        contentHash: hashContent(content),
        embedding: embedding ?? undefined,
      },
    })
  }
}