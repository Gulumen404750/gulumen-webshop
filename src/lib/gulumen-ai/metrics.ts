import { prisma, isDbConfigured } from '@/lib/prisma'
import { getGulumenAiStats } from '@/lib/gulumen-ai/usage-log'
import { KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'
import { getLatestBenchmarkSummary } from '@/lib/gulumen-ai/benchmark'

export async function getGulumenAiLearningMetrics() {
  const stats = await getGulumenAiStats()
  const stats24h = await getGulumenAiStats(new Date(Date.now() - 24 * 3600 * 1000))
  const stats7d = await getGulumenAiStats(new Date(Date.now() - 7 * 24 * 3600 * 1000))

  let knowledge = {
    approved: 0,
    pendingReview: 0,
    rejected: 0,
    archived: 0,
    chunks: 0,
    documents: 0,
  }
  let catalog: { lastSyncedAt: string | null; productCount: number } = {
    lastSyncedAt: null,
    productCount: 0,
  }

  if (isDbConfigured()) {
    const [approved, pending, rejected, archived, chunks, documents, sync] = await Promise.all([
      prisma.gulumenAiKnowledgeEntry.count({ where: { status: KNOWLEDGE_STATUS.approved } }),
      prisma.gulumenAiKnowledgeEntry.count({ where: { status: KNOWLEDGE_STATUS.pendingReview } }),
      prisma.gulumenAiKnowledgeEntry.count({ where: { status: KNOWLEDGE_STATUS.rejected } }),
      prisma.gulumenAiKnowledgeEntry.count({ where: { status: KNOWLEDGE_STATUS.archived } }),
      prisma.gulumenAiKnowledgeChunk.count(),
      prisma.gulumenAiKnowledgeDocument.count(),
      prisma.gulumenAiCatalogSyncState.findUnique({ where: { id: 'default' } }),
    ])
    knowledge = { approved, pendingReview: pending, rejected, archived, chunks, documents }
    if (sync) {
      catalog = {
        lastSyncedAt: sync.lastSyncedAt?.toISOString() ?? null,
        productCount: sync.productCount,
      }
    }
  }

  const benchmark = await getLatestBenchmarkSummary()

  return {
    api: { stats, stats24h, stats7d },
    knowledge,
    catalog,
    benchmark,
    benchmarkNote:
      'A benchmark csak előre definiált regressziós teszteseteken méri a javítás-felismerést (pl. Higgins), nem becsült éles pontosság.',
  }
}