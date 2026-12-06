import { describe, expect, it } from 'vitest'
import { wizardStepFromSearch } from '@/lib/auction-create-wizard-history'

describe('auction-create-wizard-history', () => {
  it('parses step query', () => {
    expect(wizardStepFromSearch('')).toBe(0)
    expect(wizardStepFromSearch('?step=2')).toBe(2)
    expect(wizardStepFromSearch('?step=9')).toBe(4)
    expect(wizardStepFromSearch('?step=-1')).toBe(0)
  })
})