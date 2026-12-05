import { prisma, isDbConfigured } from '@/lib/prisma'
import { KNOWLEDGE_KIND, KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'
import { measureGulumenAiStorage } from '@/lib/gulumen-ai/storage-metrics'
import { getGulumenAiStats } from '@/lib/gulumen-ai/usage-log'
import {
  getAdminAiTrainingConsentStats,
  isGulumenOwnedLearningLive,
  isAiTrainingCollectionLive,
} from '@/lib/gulumen-ai/training-consent'

const LEARNING_CRON_UTC_HOUR = 3
const BACKUP_CRON_UTC_HOUR = 4

function nextUtcDailyRun(hourUtc: number): string {
  const now = new Date()
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hourUtc, 0, 0))
  if (next.getTime() <= now.getTime()) next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString()
}

export async function getGulumenAiOperationsDashboard() {
  if (!isDbConfigured()) return null

  const [
    consent,
    storage,
    stats24h,
    catalogState,
    lastLearningCron,
    lastBackup,
    lastFailedCron,
    todayKnowledge,
    learnedProducts,
  ] = await Promise.all([
    getAdminAiTrainingConsentStats(),
    measureGulumenAiStorage(),
    getGulumenAiStats(new Date(Date.now() - 24 * 3600 * 1000)),
    prisma.gulumenAiCatalogSyncState.findUnique({ where: { id: 'default' } }),
    prisma.gulumenAiLearningLog.findFirst({
      where: { action: 'cron_task_success', note: 'gulumen-ai-learning' },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.gulumenAiBackupRun.findFirst({
      where: { status: 'success' },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.gulumenAiLearningLog.findFirst({
      where: { action: 'cron_task_failed' },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.gulumenAiKnowledgeEntry.count({
      where: { createdAt: { gte: new Date(new Date().setUTCHours(0, 0, 0, 0)) } },
    }),
    prisma.gulumenAiKnowledgeEntry.count({
      where: { kind: KNOWLEDGE_KIND.catalogProduct, status: KNOWLEDGE_STATUS.approved },
    }),
  ])

  const approvedTotal = await prisma.gulumenAiKnowledgeEntry.count({
    where: { status: KNOWLEDGE_STATUS.approved },
  })

  return {
    measuredAt: new Date().toISOString(),
    ownedLearningLive: isGulumenOwnedLearningLive(),
    userCollectionEnvLive: isAiTrainingCollectionLive(),
    consent,
    storage: {
      databasePretty: storage.databasePretty,
      aiTablesPretty: storage.aiTablesPretty,
      learnedExampleCount: storage.learnedExampleCount,
      centralStoreCount: storage.images.centralStoreCount,
      usagePercent: storage.usagePercent,
    },
    learning: {
      lastSuccessfulAt: lastLearningCron?.createdAt.toISOString() ?? catalogState?.lastSyncedAt?.toISOString() ?? null,
      nextScheduledAt: nextUtcDailyRun(LEARNING_CRON_UTC_HOUR),
      catalogLastSyncedAt: catalogState?.lastSyncedAt?.toISOString() ?? null,
      catalogProductCount: catalogState?.productCount ?? 0,
      learnedCatalogProducts: learnedProducts,
      newKnowledgeToday: todayKnowledge,
      approvedKnowledgeTotal: approvedTotal,
    },
    backup: {
      lastSuccessfulAt: lastBackup?.createdAt.toISOString() ?? null,
      lastKind: lastBackup?.kind ?? null,
      nextScheduledAt: nextUtcDailyRun(BACKUP_CRON_UTC_HOUR),
    },
    aiCost24hUsd: stats24h.estimatedCostUsd,
    aiRequests24h: stats24h.total,
    lastFailedCron: lastFailedCron
      ? {
          task: lastFailedCron.note,
          at: lastFailedCron.createdAt.toISOString(),
          snapshot: lastFailedCron.snapshot,
        }
      : null,
  }
}