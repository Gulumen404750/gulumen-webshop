import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import {
  createKnowledgeEntry,
  KNOWLEDGE_KIND,
  KNOWLEDGE_SOURCE,
  KNOWLEDGE_STATUS,
} from '@/lib/gulumen-ai/knowledge'
import type { FinalListingAiFields } from '@/lib/gulumen-ai/learning-capture'
import { diffAiSuggestionVsFinal } from '@/lib/gulumen-ai/learning-capture'

export async function recordVisionAnalysisExperience(input: {
  userId?: string
  success: boolean
  suggestion?: ListingVisionSuggestion | null
  imageFingerprint?: string
  errorCode?: string
}) {
  if (!input.success) {
    return createKnowledgeEntry({
      kind: KNOWLEDGE_KIND.visionExample,
      status: KNOWLEDGE_STATUS.pendingReview,
      title: 'Sikertelen vision elemzés',
      body: `Hiba: ${input.errorCode ?? 'vision_unavailable'}`,
      source: KNOWLEDGE_SOURCE.visionAutoFailed,
      createdByUserId: input.userId,
      metadata: {
        scopes: ['vision'],
        imageFingerprint: input.imageFingerprint,
        auto: true,
      },
    }).catch(() => null)
  }
  if (!input.suggestion) return null
  return createKnowledgeEntry({
    kind: KNOWLEDGE_KIND.visionExample,
    status: KNOWLEDGE_STATUS.pendingReview,
    title: input.suggestion.title?.slice(0, 120) ?? 'AI felismerés (ellenőrzésre)',
    body: JSON.stringify(input.suggestion, null, 2),
    source: KNOWLEDGE_SOURCE.visionAutoSuccess,
    createdByUserId: input.userId,
    metadata: {
      scopes: ['vision', 'auction'],
      imageFingerprint: input.imageFingerprint,
      brand: input.suggestion.brand,
      auto: true,
      suggestion: input.suggestion,
    },
  }).catch(() => null)
}

export async function recordListingPublishExperience(input: {
  userId: string
  aiSuggestion: ListingVisionSuggestion
  finalFields: FinalListingAiFields
  imageFingerprint?: string
}) {
  const diffs = diffAiSuggestionVsFinal(input.aiSuggestion, input.finalFields)
  if (diffs.length === 0) {
    return createKnowledgeEntry({
      kind: KNOWLEDGE_KIND.visionExample,
      status: KNOWLEDGE_STATUS.pendingReview,
      title: `Sikeres egyezés: ${input.finalFields.title.slice(0, 80)}`,
      body: 'Az eladó nem módosította az AI javaslatot – jóváhagyás után pozitív példa.',
      source: KNOWLEDGE_SOURCE.visionConfirmed,
      createdByUserId: input.userId,
      metadata: {
        scopes: ['vision'],
        imageFingerprint: input.imageFingerprint,
        finalFields: input.finalFields,
        aiSuggestion: input.aiSuggestion,
        auto: true,
      },
    }).catch(() => null)
  }
  return null
}

export async function bulkSetKnowledgeStatus(input: {
  ids: string[]
  status: string
  actorUserId?: string
}) {
  const { setKnowledgeEntryStatus } = await import('@/lib/gulumen-ai/knowledge')
  const results = []
  for (const id of input.ids.slice(0, 100)) {
    results.push(
      await setKnowledgeEntryStatus({
        id,
        status: input.status,
        actorUserId: input.actorUserId,
        note: 'bulk_moderation',
      })
    )
  }
  return results
}