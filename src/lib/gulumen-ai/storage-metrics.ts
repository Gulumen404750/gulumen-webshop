import { execSync } from 'child_process'
import { Prisma } from '@prisma/client'
import { readEnv } from '@/lib/bootstrap-auth-env'
import { prisma, isDbConfigured } from '@/lib/prisma'
import { KNOWLEDGE_KIND, KNOWLEDGE_STATUS } from '@/lib/gulumen-ai/knowledge'

const AI_TABLES = [
  'GulumenAiKnowledgeEntry',
  'GulumenAiKnowledgeChunk',
  'GulumenAiKnowledgeDocument',
  'GulumenAiLearningLog',
  'GulumenAiRequestLog',
  'GulumenAiStorageSnapshot',
  'GulumenAiKnowledgeBackup',
  'GulumenAiBenchmarkCase',
  'GulumenAiBenchmarkResult',
  'GulumenAiCatalogSyncState',
  'AuctionListingVisionCache',
  'AuctionAiVisionLog',
  'GulumenAiLearningImage',
  'GulumenAiExportJob',
  'GulumenAiBackupRun',
] as const

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MiB`
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GiB`
}

async function tableSizeBytes(table: string): Promise<number> {
  if (!(AI_TABLES as readonly string[]).includes(table)) return 0
  const rows = await prisma.$queryRaw<{ bytes: bigint }[]>`
    SELECT pg_total_relation_size(${Prisma.raw(`'"${table}"'::regclass`)})::bigint AS bytes`
  return Number(rows[0]?.bytes ?? 0)
}

async function databaseSizeBytes(): Promise<number> {
  const rows = await prisma.$queryRaw<{ bytes: bigint }[]>`
    SELECT pg_database_size(current_database())::bigint AS bytes`
  return Number(rows[0]?.bytes ?? 0)
}

function readHostDisk(): { totalBytes: number | null; freeBytes: number | null } {
  try {
    const out = execSync('df -B1 --output=size,avail / 2>/dev/null | tail -1', { encoding: 'utf8' }).trim()
    const [total, free] = out.split(/\s+/).map((x) => parseInt(x, 10))
    if (!Number.isFinite(total) || !Number.isFinite(free)) return { totalBytes: null, freeBytes: null }
    return { totalBytes: total, freeBytes: free }
  } catch {
    return { totalBytes: null, freeBytes: null }
  }
}

async function textKnowledgeBytes(): Promise<number> {
  const rows = await prisma.$queryRaw<{ bytes: bigint }[]>`
    SELECT (
      COALESCE((SELECT SUM(octet_length(body)) FROM "GulumenAiKnowledgeEntry"), 0) +
      COALESCE((SELECT SUM(octet_length(content)) FROM "GulumenAiKnowledgeChunk"), 0)
    )::bigint AS bytes`
  return Number(rows[0]?.bytes ?? 0)
}

async function vectorBytes(): Promise<number> {
  const rows = await prisma.$queryRaw<{ bytes: bigint }[]>`
    SELECT COALESCE(SUM(octet_length(embedding::text)), 0)::bigint AS bytes
    FROM "GulumenAiKnowledgeChunk" WHERE embedding IS NOT NULL`
  return Number(rows[0]?.bytes ?? 0)
}

async function cacheBytes(): Promise<number> {
  const rows = await prisma.$queryRaw<{ bytes: bigint }[]>`
  SELECT COALESCE(SUM(octet_length(suggestion::text)), 0)::bigint AS bytes FROM "AuctionListingVisionCache"`
  return Number(rows[0]?.bytes ?? 0)
}

/** Csak URL-hivatkozások – a bináris képek az eredeti CDN/aukció tárhelyen maradnak. */
async function imageReferenceStats(): Promise<{ count: number; metadataBytes: number; uniqueUrls: number }> {
  const entries = await prisma.gulumenAiKnowledgeEntry.findMany({
    select: { metadata: true },
  })
  const urls = new Set<string>()
  let metadataBytes = 0
  let count = 0
  for (const e of entries) {
    const meta = (e.metadata ?? {}) as { imageUrls?: string[]; imageFingerprint?: string }
    const list = Array.isArray(meta.imageUrls) ? meta.imageUrls : []
    if (list.length || meta.imageFingerprint) count++
    for (const u of list) {
      if (typeof u === 'string' && u.trim()) {
        urls.add(u.trim())
        metadataBytes += Buffer.byteLength(u, 'utf8')
      }
    }
  }
  return { count, metadataBytes, uniqueUrls: urls.size }
}

export async function measureGulumenAiStorage() {
  if (!isDbConfigured()) throw new Error('no_db')

  const [databaseBytes, textBytes, vectorB, cacheB, learnedExampleCount, imageRefs, learningImageAgg] =
    await Promise.all([
    databaseSizeBytes(),
    textKnowledgeBytes(),
    vectorBytes(),
    cacheBytes(),
    prisma.gulumenAiKnowledgeEntry.count({
      where: {
        kind: { in: [KNOWLEDGE_KIND.visionExample, KNOWLEDGE_KIND.qaFix, KNOWLEDGE_KIND.document] },
        status: { in: [KNOWLEDGE_STATUS.approved, KNOWLEDGE_STATUS.pendingReview] },
      },
    }),
    imageReferenceStats(),
    prisma.gulumenAiLearningImage.aggregate({
      where: { gdprErasedAt: null },
      _count: true,
      _sum: { byteSize: true },
    }),
  ])

  const tableBreakdown: { table: string; bytes: number; pretty: string }[] = []
  let aiTablesBytes = 0
  for (const t of AI_TABLES) {
    const bytes = await tableSizeBytes(t)
    aiTablesBytes += bytes
    tableBreakdown.push({ table: t, bytes, pretty: formatBytes(bytes) })
  }

  const host = readHostDisk()
  const quotaGb = parseFloat(readEnv('GULUMEN_AI_STORAGE_QUOTA_GB') ?? '')
  const quotaBytes = Number.isFinite(quotaGb) && quotaGb > 0 ? Math.floor(quotaGb * 1024 * 1024 * 1024) : null
  const usedForQuota = quotaBytes ? databaseBytes : null
  const usagePercent = quotaBytes && usedForQuota != null ? (usedForQuota / quotaBytes) * 100 : null

  return {
    measuredAt: new Date().toISOString(),
    databaseBytes,
    databasePretty: formatBytes(databaseBytes),
    aiTablesBytes,
    aiTablesPretty: formatBytes(aiTablesBytes),
    textKnowledgeBytes: textBytes,
    textKnowledgePretty: formatBytes(textBytes),
    vectorBytes: vectorB,
    vectorPretty: formatBytes(vectorB),
    cacheBytes: cacheB,
    cachePretty: formatBytes(cacheB),
    learnedExampleCount,
    images: {
      learningEntriesWithRefs: imageRefs.count,
      uniqueImageUrls: imageRefs.uniqueUrls,
      metadataUrlBytes: imageRefs.metadataBytes,
      metadataUrlPretty: formatBytes(imageRefs.metadataBytes),
      centralStoreCount: learningImageAgg._count,
      centralStoreBytes: Number(learningImageAgg._sum.byteSize ?? 0),
      centralStorePretty: formatBytes(Number(learningImageAgg._sum.byteSize ?? 0)),
      note:
        'Központi tanulási képtár: fingerprint/SHA-256 dedupe – egy fájl, több rekord. Metadata-ban továbbra is lehet URL; jóváhagyott példákhoz archivált bináris a Bunny-n vagy GULUMEN_AI_LEARNING_IMAGE_DIR-ben.',
    },
    quotaDisclaimer:
      'A GULUMEN_AI_STORAGE_QUOTA_GB csak figyelmeztetési küszöb – nem a Railway/szolgáltató tényleges DB-kapacitása.',
    host,
    quotaBytes,
    quotaPretty: quotaBytes ? formatBytes(quotaBytes) : null,
    usagePercent,
    warnings: usagePercent != null ? storageWarningLevel(usagePercent) : [],
    tableBreakdown,
  }
}

function storageWarningLevel(percent: number): Array<'info' | 'warn70' | 'warn85' | 'critical95'> {
  const out: Array<'info' | 'warn70' | 'warn85' | 'critical95'> = []
  if (percent >= 70) out.push('warn70')
  if (percent >= 85) out.push('warn85')
  if (percent >= 95) out.push('critical95')
  return out
}

export async function recordStorageSnapshotIfDue(minIntervalMs = 3600_000) {
  if (!isDbConfigured()) return null
  const latest = await prisma.gulumenAiStorageSnapshot.findFirst({ orderBy: { recordedAt: 'desc' } })
  if (latest && Date.now() - latest.recordedAt.getTime() < minIntervalMs) return latest

  const m = await measureGulumenAiStorage()
  return prisma.gulumenAiStorageSnapshot.create({
    data: {
      databaseBytes: BigInt(m.databaseBytes),
      aiTablesBytes: BigInt(m.aiTablesBytes),
      textKnowledgeBytes: BigInt(m.textKnowledgeBytes),
      vectorBytes: BigInt(m.vectorBytes),
      cacheBytes: BigInt(m.cacheBytes),
      learnedExampleCount: m.learnedExampleCount,
      imageRefCount: m.images.uniqueImageUrls,
      hostTotalBytes: m.host.totalBytes != null ? BigInt(m.host.totalBytes) : null,
      hostFreeBytes: m.host.freeBytes != null ? BigInt(m.host.freeBytes) : null,
    },
  })
}

export async function getStorageGrowthStats() {
  if (!isDbConfigured()) return null
  const now = new Date()
  const dayAgo = new Date(now.getTime() - 24 * 3600 * 1000)
  const weekAgo = new Date(now.getTime() - 7 * 24 * 3600 * 1000)
  const monthAgo = new Date(now.getTime() - 30 * 24 * 3600 * 1000)

  const [latest, d, w, m] = await Promise.all([
    prisma.gulumenAiStorageSnapshot.findFirst({ orderBy: { recordedAt: 'desc' } }),
    prisma.gulumenAiStorageSnapshot.findFirst({
      where: { recordedAt: { lte: dayAgo } },
      orderBy: { recordedAt: 'desc' },
    }),
    prisma.gulumenAiStorageSnapshot.findFirst({
      where: { recordedAt: { lte: weekAgo } },
      orderBy: { recordedAt: 'desc' },
    }),
    prisma.gulumenAiStorageSnapshot.findFirst({
      where: { recordedAt: { lte: monthAgo } },
      orderBy: { recordedAt: 'desc' },
    }),
  ])

  if (!latest) return null
  const cur = Number(latest.aiTablesBytes)
  const growth = {
    dailyBytes: d ? cur - Number(d.aiTablesBytes) : null,
    weeklyBytes: w ? cur - Number(w.aiTablesBytes) : null,
    monthlyBytes: m ? cur - Number(m.aiTablesBytes) : null,
  }

  const quotaGb = parseFloat(readEnv('GULUMEN_AI_STORAGE_QUOTA_GB') ?? '')
  const quotaBytes = Number.isFinite(quotaGb) && quotaGb > 0 ? quotaGb * 1024 ** 3 : null
  let projectedFullAt: string | null = null
  const weekly = growth.weeklyBytes
  if (quotaBytes && weekly != null && weekly > 0) {
    const remaining = quotaBytes - cur
    const days = remaining / (weekly / 7)
    if (days > 0 && days < 3650) {
      projectedFullAt = new Date(now.getTime() + days * 86400_000).toISOString()
    }
  }

  const costPerGb = parseFloat(readEnv('GULUMEN_AI_STORAGE_COST_PER_GB_MONTH_USD') ?? '')
  const estimatedMonthlyCostUsd =
    Number.isFinite(costPerGb) && costPerGb > 0
      ? (cur / (1024 ** 3)) * costPerGb
      : null

  return {
    growth,
    projectedFullAt,
    estimatedMonthlyCostUsd,
    costNote:
      estimatedMonthlyCostUsd == null
        ? 'Költség csak GULUMEN_AI_STORAGE_COST_PER_GB_MONTH_USD beállítás után számított (nem becslés).'
        : undefined,
    snapshotCount: await prisma.gulumenAiStorageSnapshot.count(),
  }
}