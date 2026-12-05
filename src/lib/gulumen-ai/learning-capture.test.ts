import { describe, expect, it } from 'vitest'
import { diffAiSuggestionVsFinal } from '@/lib/gulumen-ai/learning-capture'
import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'

describe('diffAiSuggestionVsFinal', () => {
  it('detects Higgins bomber corrections (brand, color, category confusion)', () => {
    const ai: ListingVisionSuggestion = {
      provider: 'test',
      title: 'Fekete bőr kanapé huzat',
      brand: 'Ismeretlen',
      colorIds: ['brown'],
      categoryPathSlugs: ['home', 'furniture'],
    }
    const final = {
      title: 'Higgins női fekete bomber dzseki M',
      brand: 'Higgins',
      size: 'M',
      colorIds: ['black'],
      materials: ['PU műbőr'],
      categoryNodeId: 'leaf-bomber',
      conditionId: 'very_good',
    }
    const diffs = diffAiSuggestionVsFinal(ai, final)
    expect(diffs.some((d) => d.field === 'brand')).toBe(true)
    expect(diffs.some((d) => d.field === 'colors')).toBe(true)
    expect(diffs.some((d) => d.field === 'title')).toBe(true)
  })
})