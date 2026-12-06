import { describe, expect, it, vi, afterEach } from 'vitest'
import { wizardStepFromSearch, writeWizardStepUrl } from '@/lib/auction-create-wizard-history'

describe('auction-create-wizard-history', () => {
  it('parses step query', () => {
    expect(wizardStepFromSearch('')).toBe(0)
    expect(wizardStepFromSearch('?step=2')).toBe(2)
    expect(wizardStepFromSearch('?step=9')).toBe(4)
    expect(wizardStepFromSearch('?step=-1')).toBe(0)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('strips new=1 when syncing step to the url', () => {
    vi.stubGlobal('window', {
      location: { href: 'https://www.gulumen.com/auction/create?new=1&step=1' },
      history: { replaceState: vi.fn() },
    })
    writeWizardStepUrl(1, 'replace')
    expect(window.history.replaceState).toHaveBeenCalledWith(
      { auctionWizardStep: 1 },
      '',
      'https://www.gulumen.com/auction/create?step=1'
    )
  })
})