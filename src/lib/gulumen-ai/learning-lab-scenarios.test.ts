import { describe, expect, it } from 'vitest'
import { collectStructuredFieldSignals } from '@/lib/gulumen-ai/structured-field-learning'
import { LEARNING_LAB_SCENARIOS } from '@/lib/gulumen-ai/learning-lab-scenarios'

describe('learning lab scenarios', () => {
  it('unchanged scenario marks brand as acceptedAsIs', () => {
    const s = LEARNING_LAB_SCENARIOS.unchanged
    const signals = collectStructuredFieldSignals(s.ai, s.final)
    expect(signals.some((x) => x.field === 'brand' && x.acceptedAsIs)).toBe(true)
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