import { prisma, isDbConfigured } from '@/lib/prisma'
import { diffAiSuggestionVsFinal } from '@/lib/gulumen-ai/learning-capture'
import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'

export type BenchmarkSummary = {
  ranAt: string
  total: number
  passed: number
  failed: number
  fieldAccuracy: Record<string, { correct: number; total: number }>
}

export async function runGulumenAiBenchmarkSuite(): Promise<BenchmarkSummary | null> {
  if (!isDbConfigured()) return null
  const cases = await prisma.gulumenAiBenchmarkCase.findMany({ where: { active: true } })
  const fieldAccuracy: Record<string, { correct: number; total: number }> = {}
  let passed = 0
  let failed = 0

  for (const c of cases) {
    if (c.kind !== 'vision_diff') continue
    const payload = c.payload as {
      ai?: ListingVisionSuggestion
      final?: Record<string, unknown>
      requiredFields?: string[]
    }
    const ai = { ...payload.ai, provider: 'benchmark' } as ListingVisionSuggestion
    const final = {
      title: String(payload.final?.title ?? ''),
      brand: payload.final?.brand ? String(payload.final.brand) : undefined,
      size: payload.final?.size ? String(payload.final.size) : undefined,
      colorIds: Array.isArray(payload.final?.colorIds) ? (payload.final!.colorIds as string[]) : [],
      materials: Array.isArray(payload.final?.materials) ? (payload.final!.materials as string[]) : [],
      categoryNodeId: payload.final?.categoryNodeId ? String(payload.final.categoryNodeId) : undefined,
      conditionId: payload.final?.conditionId ? String(payload.final.conditionId) : undefined,
    }
    const diffs = diffAiSuggestionVsFinal(ai, final)
    const diffFields = new Set(diffs.map((d) => d.field))
    const required = payload.requiredFields ?? ['brand', 'colors', 'title']
    const casePassed = required.every((f) => {
      const key = f === 'colors' ? 'colors' : f
      fieldAccuracy[key] = fieldAccuracy[key] ?? { correct: 0, total: 0 }
      fieldAccuracy[key]!.total++
      const ok = diffFields.has(key)
      if (ok) fieldAccuracy[key]!.correct++
      return ok
    })
    if (casePassed) passed++
    else failed++
    await prisma.gulumenAiBenchmarkResult.create({
      data: {
        caseId: c.id,
        passed: casePassed,
        details: { diffs, requiredFields: required },
      },
    })
  }

  return {
    ranAt: new Date().toISOString(),
    total: passed + failed,
    passed,
    failed,
    fieldAccuracy,
  }
}

export async function getLatestBenchmarkSummary(): Promise<BenchmarkSummary | null> {
  if (!isDbConfigured()) return null
  const rows = await prisma.gulumenAiBenchmarkResult.findMany({
    orderBy: { ranAt: 'desc' },
    take: 200,
  })
  if (!rows.length) return null
  const latestRun = rows[0]!.ranAt
  const batch = rows.filter((r) => r.ranAt.getTime() === latestRun.getTime())
  const fieldAccuracy: Record<string, { correct: number; total: number }> = {}
  let passed = 0
  for (const r of batch) {
    if (r.passed) passed++
    const details = r.details as { requiredFields?: string[]; diffs?: { field: string }[] }
    const diffFields = new Set((details.diffs ?? []).map((d) => d.field))
    for (const f of details.requiredFields ?? []) {
      fieldAccuracy[f] = fieldAccuracy[f] ?? { correct: 0, total: 0 }
      fieldAccuracy[f]!.total++
      if (diffFields.has(f === 'colors' ? 'colors' : f)) fieldAccuracy[f]!.correct++
    }
  }
  return {
    ranAt: latestRun.toISOString(),
    total: batch.length,
    passed,
    failed: batch.length - passed,
    fieldAccuracy,
  }
}