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
    expect(brand?.acceptedAsIs).toBe(false)
    expect(isReliableStructuredSignal(brand!)).toBe(true)
  })

  it('includes unchanged accepted fields as training signal', () => {
    const ai: ListingVisionSuggestion = {
      provider: 't',
      brand: 'Nike',
      size: '42',
      conditionId: 'good',
      categoryNodeId: 'shoes',
    }
    const final = {
      title: 'cím',
      brand: 'Nike',
      size: '42',
      conditionId: 'good',
      categoryNodeId: 'shoes',
    }
    const signals = collectStructuredFieldSignals(ai, final)
    const brand = signals.find((s) => s.field === 'brand')
    expect(brand?.acceptedAsIs).toBe(true)
    expect(brand?.finalValue).toBe('Nike')
    expect(signals.some((s) => s.field === 'brand' && s.acceptedAsIs)).toBe(true)
  })

  it('learns correction from final value only when AI differed', () => {
    const ai: ListingVisionSuggestion = { provider: 't', brand: 'Ismeretlen', size: 'S' }
    const final = { title: 'x', brand: 'Acme', size: 'M' }
    const brand = collectStructuredFieldSignals(ai, final).find((s) => s.field === 'brand')
    expect(brand?.acceptedAsIs).toBe(false)
    expect(brand?.finalValue).toBe('Acme')
    expect(brand?.aiValue).toBe('Ismeretlen')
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