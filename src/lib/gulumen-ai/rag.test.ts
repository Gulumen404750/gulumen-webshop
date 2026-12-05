import { describe, expect, it } from 'vitest'
import { formatRagHitsForPrompt } from '@/lib/gulumen-ai/rag'

describe('formatRagHitsForPrompt', () => {
  it('returns empty for no hits', () => {
    expect(formatRagHitsForPrompt([], 'HEADER')).toBe('')
  })

  it('formats numbered chunks', () => {
    const out = formatRagHitsForPrompt(
      [
        {
          entryId: '1',
          chunkId: 'c1',
          title: 'Higgins',
          content: 'Női bomber dzseki',
          score: 3,
          kind: 'vision_example',
        },
      ],
      'RAG:'
    )
    expect(out).toContain('RAG:')
    expect(out).toContain('Higgins')
    expect(out).toContain('bomber')
  })
})