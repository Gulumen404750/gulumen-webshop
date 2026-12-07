import { describe, expect, it } from 'vitest'
import {
  applyListingVisionSuggestion,
  stripDescriptionFromSuggestion,
} from '@/lib/auction-listing-vision-client'
import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'

const sample: ListingVisionSuggestion = {
  provider: 'test',
  title: 'AI cím',
  description: 'AI leírás',
  brand: 'Márka',
  reviewFields: ['title', 'description'],
}

describe('auction-listing-vision-client', () => {
  it('never applies AI description to draft', () => {
    const next = applyListingVisionSuggestion(
      {
        title: '',
        description: '',
        category: '',
        subcategory: '',
        categoryNodeId: '',
        brand: '',
        productModel: '',
        size: '',
        customSize: '',
        colorIds: [],
        materials: [],
        conditionId: '',
        defects: '',
        aiSellerHint: '',
        touched: {},
      },
      sample,
      'fp1'
    )
    expect(next.title).toBe('AI cím')
    expect(next.description).toBe('')
    expect(next.brand).toBe('Márka')
    expect(next.aiVisionCache?.suggestion.description).toBeUndefined()
  })

  it('respects touched fields', () => {
    const next = applyListingVisionSuggestion(
      {
        title: 'Kézi',
        description: 'Saját leírás',
        category: '',
        subcategory: '',
        categoryNodeId: '',
        brand: '',
        productModel: '',
        size: '',
        customSize: '',
        colorIds: [],
        materials: [],
        conditionId: '',
        defects: '',
        aiSellerHint: '',
        touched: { title: true, description: true },
      },
      sample,
      'fp2'
    )
    expect(next.title).toBe('Kézi')
    expect(next.description).toBe('Saját leírás')
  })

  it('strips description from cached suggestion', () => {
    const stripped = stripDescriptionFromSuggestion(sample)
    expect(stripped.description).toBeUndefined()
    expect(stripped.reviewFields).toEqual(['title'])
  })
})