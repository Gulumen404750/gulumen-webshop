import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import {
  createKnowledgeEntry,
  KNOWLEDGE_KIND,
  KNOWLEDGE_SOURCE,
  KNOWLEDGE_STATUS,
} from '@/lib/gulumen-ai/knowledge'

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

/** Eladói javítások – pending_review, nem kerülnek automatikusan a közös tudásbázisba. */
export async function captureAuctionListingAiCorrections(input: {
  userId: string
  imageFingerprint?: string
  aiSuggestion: ListingVisionSuggestion
  finalFields: FinalListingAiFields
  imageUrls?: string[]
}) {
  const diffs = diffAiSuggestionVsFinal(input.aiSuggestion, input.finalFields)
  if (diffs.length === 0) return null

  const { userMayContributeToAiTraining, AI_TRAINING_POLICY_VERSION } = await import(
    '@/lib/gulumen-ai/training-consent'
  )
  if (!(await userMayContributeToAiTraining(input.userId))) return null

  const bodyLines = diffs.map((d) => `- ${d.field}: AI="${d.aiValue}" → helyes="${d.finalValue}"`)
  const title =
    input.finalFields.brand?.trim() ||
    input.aiSuggestion.brand?.trim() ||
    input.finalFields.title.slice(0, 80)

  const entry = await createKnowledgeEntry({
    kind: KNOWLEDGE_KIND.visionExample,
    status: KNOWLEDGE_STATUS.pendingReview,
    title: `Javítás: ${title}`,
    body: [
      'Eladó kijavította az AI javaslatot (jóváhagyás előtt nem használható automatikusan).',
      ...bodyLines,
      input.finalFields.description
        ? `\nVégleges leírás (részlet): ${input.finalFields.description.slice(0, 400)}`
        : '',
    ]
      .filter(Boolean)
      .join('\n'),
    source: KNOWLEDGE_SOURCE.sellerCorrection,
    createdByUserId: input.userId,
    metadata: {
      scopes: ['vision', 'auction'],
      brand: input.finalFields.brand ?? input.aiSuggestion.brand,
      imageFingerprint: input.imageFingerprint,
      imageUrls: input.imageUrls?.slice(0, 3),
      diffs,
      aiSuggestion: input.aiSuggestion,
      finalFields: input.finalFields,
      aiTrainingConsentVersion: AI_TRAINING_POLICY_VERSION,
      consentBasis: 'ai_training_consent',
    },
  })
  if (entry && input.imageUrls?.length) {
    const { ensureLearningImagesArchivedForEntry } = await import('@/lib/gulumen-ai/learning-image-store')
    void ensureLearningImagesArchivedForEntry(entry.id, {
      uploaderUserId: input.userId,
      consentBasis: 'ai_training_consent',
    })
  }
  return entry
}