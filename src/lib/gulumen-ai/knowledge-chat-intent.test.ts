import { describe, expect, it, vi } from 'vitest'

const searchApprovedKnowledgeRag = vi.hoisted(() => vi.fn(async () => []))
vi.mock('@/lib/gulumen-ai/rag', () => ({
  searchApprovedKnowledgeRag,
  formatRagHitsForPrompt: () => '',
}))
vi.mock('@/lib/gulumen-ai/embeddings', () => ({ embedTextOpenAi: async () => null }))
vi.mock('@/lib/prisma', () => ({ prisma: {}, isDbConfigured: () => false }))

describe('shop chat RAG catalog knowledge gate', () => {
  it('preserves approved service/instruction knowledge but excludes catalog entries in conversation', async () => {
    const { getApprovedKnowledgeForAssistant } = await import('./knowledge')
    await getApprovedKnowledgeForAssistant({ query: 'Csak beszélgetni akarok', locale: 'hu', includeCatalogProducts: false })
    expect(searchApprovedKnowledgeRag).toHaveBeenLastCalledWith(expect.objectContaining({
      kinds: ['instruction', 'fact', 'qa_fix'],
    }))
  })

  it('keeps catalog entries for explicit shopping and existing other callers', async () => {
    const { getApprovedKnowledgeForAssistant } = await import('./knowledge')
    for (const includeCatalogProducts of [true, undefined]) {
      await getApprovedKnowledgeForAssistant({ query: 'Lámpát keresek', locale: 'hu', includeCatalogProducts })
      expect(searchApprovedKnowledgeRag).toHaveBeenLastCalledWith(expect.objectContaining({
        kinds: ['instruction', 'fact', 'qa_fix', 'catalog_product'],
      }))
    }
  })
})
