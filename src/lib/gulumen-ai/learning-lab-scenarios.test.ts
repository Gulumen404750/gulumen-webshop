import { describe, expect, it } from 'vitest'
import {
  collectStructuredFieldSignals,
  shouldIngestStructuredSignal,
  structuredFieldLearningKind,
} from '@/lib/gulumen-ai/structured-field-learning'
import { LEARNING_LAB_SCENARIOS } from '@/lib/gulumen-ai/learning-lab-scenarios'

describe('learning lab scenarios', () => {
  it('confirmed unchanged ingests; unreviewed unchanged does not', () => {
    const confirmed = LEARNING_LAB_SCENARIOS.confirmed_unchanged
    const unreviewed = LEARNING_LAB_SCENARIOS.unreviewed_unchanged
    const brandConfirmed = collectStructuredFieldSignals(confirmed.ai, confirmed.final).find(
      (x) => x.field === 'brand'
    )!
    const brandUnreviewed = collectStructuredFieldSignals(unreviewed.ai, unreviewed.final).find(
      (x) => x.field === 'brand'
    )!
    expect(brandConfirmed.acceptedAsIs).toBe(true)
    expect(structuredFieldLearningKind(brandConfirmed, true)).toBe('confirmed_ai')
    expect(shouldIngestStructuredSignal(brandUnreviewed, false)).toBe(false)
  })

  it('manual scenario has size manualOnly', () => {
    const s = LEARNING_LAB_SCENARIOS.manual_only
    const signals = collectStructuredFieldSignals(s.ai, s.final)
    const size = signals.find((x) => x.field === 'size')
    expect(size?.manualOnly).toBe(true)
    expect(size?.finalValue).toBe('L')
  })

  it('corrected scenario does not include title in signals', () => {
    const s = LEARNING_LAB_SCENARIOS.corrected
    const signals = collectStructuredFieldSignals(s.ai, s.final)
    expect(signals.every((x) => x.field !== 'title')).toBe(true)
    expect(signals.some((x) => x.field === 'brand' && !x.acceptedAsIs)).toBe(true)
  })
})