import { describe, expect, it } from 'vitest'
import {
  buildFieldRuleKey,
  collectStructuredFieldSignals,
  isReliableStructuredSignal,
} from '@/lib/gulumen-ai/structured-field-learning'
import type { ListingVisionSuggestion } from '@/lib/auction-listing-vision'

describe('structured field learning signals', () => {
  it('learns brand/material/category corrections not title/description', () => {
    const ai: ListingVisionSuggestion = {
      provider: 'test',
      title: 'Rossz cím',
      brand: 'Ismeretlen',
      colorIds: ['brown'],
      categoryNodeId: 'wrong',
    }
    const final = {
      title: 'Higgins bomber',
      description: 'hosszú leírás',
      brand: 'Higgins',
      colorIds: ['black'],
      materials: ['PU műbőr'],
      categoryNodeId: 'leaf-bomber',
      conditionId: 'very_good',
    }
    const signals = collectStructuredFieldSignals(ai, final)
    expect(signals.some((s) => s.field === 'brand' && s.finalValue === 'Higgins')).toBe(true)
    expect(signals.some((s) => s.field === 'materials')).toBe(true)
    expect(signals.some((s) => s.field === 'title')).toBe(false)
  })

  it('includes manual-only fill when AI left field empty', () => {
    const ai: ListingVisionSuggestion = { provider: 't', title: 'x' }
    const final = { title: 'x', brand: 'Acme', colorIds: ['red'] }
    const signals = collectStructuredFieldSignals(ai, final)
    const brand = signals.find((s) => s.field === 'brand')
    expect(brand?.manualOnly).toBe(true)
    expect(isReliableStructuredSignal(brand!)).toBe(true)
  })

  it('builds stable rule keys per field context', () => {
    const k1 = buildFieldRuleKey({
      field: 'brand',
      categoryNodeId: 'cat1',
      brandHint: 'Higgins',
      imageFingerprint: 'abcdef1234567890',
    })
    const k2 = buildFieldRuleKey({
      field: 'brand',
      categoryNodeId: 'cat1',
      brandHint: 'Higgins',
      imageFingerprint: 'abcdef1234567890',
    })
    expect(k1).toBe(k2)
  })
})