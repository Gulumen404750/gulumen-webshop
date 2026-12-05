import { prisma, isDbConfigured } from '@/lib/prisma'
import { KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'
import { cosineSimilarity } from '@/lib/gulumen-ai/embeddings'

const STOP = new Set(['a', 'az', 'és', 'hogy', 'nem', 'the', 'and', 'for', 'with', 'van', 'egy'])

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-záéíóöőúüű0-9\s-]/gi, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t))
}

export type RagSearchHit = {
  entryId: string
  chunkId: string
  title: string | null
  content: string
  score: number
  kind: string
}

export async function searchApprovedKnowledgeRag(params: {
  query: string
  kinds?: string[]
  limit?: number
  maxChars?: number
  queryEmbedding?: number[] | null
}): Promise<RagSearchHit[]> {
  if (!isDbConfigured()) return []
  const limit = params.limit ?? 12
  const maxChars = params.maxChars ?? 4500
  const tokens = tokenize(params.query)
  if (tokens.length === 0 && !params.queryEmbedding?.length) return []

  const kinds = params.kinds ?? [
    'instruction',
    'fact',
    'qa_fix',
    'vision_example',
    'catalog_product',
  ]

  const chunks = await prisma.gulumenAiKnowledgeChunk.findMany({
    where: {
      entry: {
        status: KNOWLEDGE_STATUS.approved,
        kind: { in: kinds },
      },
    },
    include: {
      entry: { select: { id: true, title: true, kind: true, body: true } },
    },
    take: 500,
    orderBy: { updatedAt: 'desc' },
  })

  const scored: RagSearchHit[] = []
  for (const ch of chunks) {
    const hay = `${ch.entry.title ?? ''} ${ch.content}`.toLowerCase()
    let score = 0
    for (const t of tokens) {
      if (hay.includes(t)) score += t.length > 5 ? 2 : 1
    }
    if (params.queryEmbedding?.length && Array.isArray(ch.embedding)) {
      const emb = ch.embedding as number[]
      if (emb.length === params.queryEmbedding.length) {
        score += cosineSimilarity(params.queryEmbedding, emb) * 10
      }
    }
    if (score <= 0) continue
    scored.push({
      entryId: ch.entry.id,
      chunkId: ch.id,
      title: ch.entry.title,
      content: ch.content,
      score,
      kind: ch.entry.kind,
    })
  }

  scored.sort((a, b) => b.score - a.score)
  const out: RagSearchHit[] = []
  let chars = 0
  for (const h of scored.slice(0, limit)) {
    if (chars + h.content.length > maxChars) break
    out.push(h)
    chars += h.content.length
  }
  return out
}

export function formatRagHitsForPrompt(hits: RagSearchHit[], header: string): string {
  if (!hits.length) return ''
  const body = hits
    .map((h, i) => {
      const title = h.title ? `[${h.title}] ` : ''
      return `${i + 1}. ${title}${h.content.trim()}`
    })
    .join('\n\n')
  return `${header}\n${body}`
}