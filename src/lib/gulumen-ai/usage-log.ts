import { prisma, isDbConfigured } from '@/lib/prisma'
import type { GulumenAiFeature, GulumenAiProvider } from '@/lib/gulumen-ai/types'

export async function logGulumenAiRequest(input: {
  feature: GulumenAiFeature
  userId?: string | null
  success: boolean
  provider: GulumenAiProvider | string
  model?: string | null
  promptTokens?: number | null
  completionTokens?: number | null
  latencyMs?: number | null
  estimatedCostUsd?: number | null
  errorCode?: string | null
}) {
  if (!isDbConfigured()) return
  await prisma.gulumenAiRequestLog.create({
    data: {
      feature: input.feature,
      userId: input.userId ?? null,
      success: input.success,
      provider: input.provider,
      model: input.model ?? null,
      promptTokens: input.promptTokens ?? null,
      completionTokens: input.completionTokens ?? null,
      latencyMs: input.latencyMs ?? null,
      estimatedCostUsd: input.estimatedCostUsd ?? null,
      errorCode: input.errorCode ?? null,
    },
  })
}

export function estimateOpenAiCostUsd(model: string, promptTokens: number, completionTokens: number): number {
  const m = model.toLowerCase()
  if (m.includes('gpt-4o-mini')) {
    return (promptTokens / 1_000_000) * 0.15 + (completionTokens / 1_000_000) * 0.6
  }
  return (promptTokens + completionTokens) / 1_000_000 * 1
}

export async function getGulumenAiStats(since?: Date) {
  if (!isDbConfigured()) {
    return {
      total: 0,
      success: 0,
      failed: 0,
      estimatedCostUsd: 0,
      avgLatencyMs: 0,
      byFeature: [] as { feature: string; count: number }[],
    }
  }
  const where = since ? { createdAt: { gte: since } } : undefined
  const [agg, byFeature, latency] = await Promise.all([
    prisma.gulumenAiRequestLog.aggregate({
      where,
      _count: true,
      _sum: { estimatedCostUsd: true },
    }),
    prisma.gulumenAiRequestLog.groupBy({
      by: ['feature'],
      where,
      _count: true,
    }),
    prisma.gulumenAiRequestLog.aggregate({
      where: { ...where, latencyMs: { not: null } },
      _avg: { latencyMs: true },
    }),
  ])
  const success = await prisma.gulumenAiRequestLog.count({ where: { ...where, success: true } })
  const total = agg._count
  return {
    total,
    success,
    failed: total - success,
    estimatedCostUsd: agg._sum.estimatedCostUsd ?? 0,
    avgLatencyMs: latency._avg.latencyMs ?? 0,
    byFeature: byFeature.map((r) => ({ feature: r.feature, count: r._count })),
  }
}