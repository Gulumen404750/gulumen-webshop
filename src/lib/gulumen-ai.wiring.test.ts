import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('gulumen ai hub wiring', () => {
  const analyze = readFileSync(
    join(process.cwd(), 'src/app/api/me/auction/vision/analyze/route.ts'),
    'utf-8'
  )
  const vision = readFileSync(join(process.cwd(), 'src/lib/auction-listing-vision.ts'), 'utf-8')

  it('auction vision uses central gulumen-ai module', () => {
    expect(analyze).toContain('gulumen_ai_not_configured')
    expect(analyze).toContain('getCachedListingVision')
    expect(vision).toContain('gulumenOpenAiVisionJson')
    expect(vision).toContain('logGulumenAiRequest')
  })
})