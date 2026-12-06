import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
export type FinalListingAiFields = {
  title: string
  description?: string
  brand?: string
  productModel?: string
  size?: string
  colorIds?: string[]
  materials?: string[]
  categoryNodeId?: string
  conditionId?: string
  defects?: string
}

function norm(v: string | undefined | null): string {
  return (v ?? '').trim().toLowerCase()
}

function arraysEqual(a?: string[], b?: string[]): boolean {
  const sa = [...(a ?? [])].map(norm).sort().join('|')
  const sb = [...(b ?? [])].map(norm).sort().join('|')
  return sa === sb
}

export function diffAiSuggestionVsFinal(
  ai: ListingVisionSuggestion,
  final: FinalListingAiFields
): Array<{ field: string; aiValue: string; finalValue: string }> {
  const diffs: Array<{ field: string; aiValue: string; finalValue: string }> = []
  const checks: Array<[string, string | undefined, string | undefined]> = [
    ['brand', ai.brand, final.brand],
    ['productModel', ai.productModel, final.productModel],
    ['size', ai.size, final.size],
    ['title', ai.title, final.title],
    ['conditionId', ai.conditionId, final.conditionId],
    ['categoryNodeId', ai.categoryNodeId, final.categoryNodeId],
    ['defects', ai.defects, final.defects],
  ]
  for (const [field, a, f] of checks) {
    if (!a && !f) continue
    if (norm(a) !== norm(f) && norm(f)) {
      diffs.push({ field, aiValue: String(a ?? ''), finalValue: String(f ?? '') })
    }
  }
  if (!arraysEqual(ai.colorIds, final.colorIds) && (final.colorIds?.length ?? 0) > 0) {
    diffs.push({
      field: 'colors',
      aiValue: (ai.colorIds ?? []).join(', '),
      finalValue: (final.colorIds ?? []).join(', '),
    })
  }
  if (!arraysEqual(ai.materials, final.materials) && (final.materials?.length ?? 0) > 0) {
    diffs.push({
      field: 'materials',
      aiValue: (ai.materials ?? []).join(', '),
      finalValue: (final.materials ?? []).join(', '),
    })
  }
  return diffs
}

/**
 * Közzététel után: strukturált mezőtanulás (háttérben, nem blokkol).
 * Nem ment fotót, leírást vagy piszkozatot – lásd structured-field-learning.
 */
export async function captureAuctionListingAiCorrections(input: {
  userId: string
  imageFingerprint?: string
  aiSuggestion: ListingVisionSuggestion
  finalFields: FinalListingAiFields
  imageUrls?: string[]
  productDataReviewConfirmed?: boolean
}) {
  void input.imageUrls
  const { ingestStructuredFieldLearning } = await import('@/lib/gulumen-ai/structured-field-learning')
  return ingestStructuredFieldLearning({
    userId: input.userId,
    aiSuggestion: input.aiSuggestion,
    finalFields: input.finalFields,
    imageFingerprint: input.imageFingerprint,
    productDataReviewConfirmed: input.productDataReviewConfirmed,
  })
}