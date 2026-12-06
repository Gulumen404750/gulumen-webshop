import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'
import type { FinalListingAiFields } from '@/lib/gulumen-ai/learning-capture'

/** Vision analyze – nincs automatikus tudásbázis-bejegyzés (csak usage log külön). */
export async function recordVisionAnalysisExperience(_input: {
  userId?: string
  success: boolean
  suggestion?: ListingVisionSuggestion | null
  imageFingerprint?: string
  errorCode?: string
}) {
  return null
}

/** Közzététel – tisztán AI egyezés nem tanulási esemény (nem gyűjtünk AI-tippeket). */
export async function recordListingPublishExperience(_input: {
  userId: string
  aiSuggestion: ListingVisionSuggestion
  finalFields: FinalListingAiFields
  imageFingerprint?: string
}) {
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