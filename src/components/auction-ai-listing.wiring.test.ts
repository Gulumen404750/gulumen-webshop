import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction AI listing wiring', () => {
  const wizard = readFileSync(join(process.cwd(), 'src/components/auction/CreateAuctionWizard.tsx'), 'utf-8')
  const step = readFileSync(
    join(process.cwd(), 'src/components/auction/AuctionListingProductStep.tsx'),
    'utf-8'
  )
  const analyze = readFileSync(
    join(process.cwd(), 'src/app/api/me/auction/vision/analyze/route.ts'),
    'utf-8'
  )

  it('wizard auto-runs vision without manual recognize button', () => {
    expect(wizard).toContain('AuctionListingProductStep')
    expect(wizard).not.toContain('/api/auction/ai-suggest')
    expect(wizard).toContain('useAuctionListingVisionAuto')
    expect(step).not.toContain('auction.listing.aiRecognize')
    expect(step).not.toContain('/api/me/auction/vision/analyze')
    expect(step).toContain('auction.listing.aiRunning')
  })

  it('vision analyze refuses without API configuration', () => {
    expect(analyze).toContain('gulumen_ai_not_configured')
    expect(analyze).toContain('analyzeListingFromImages')
  })
})