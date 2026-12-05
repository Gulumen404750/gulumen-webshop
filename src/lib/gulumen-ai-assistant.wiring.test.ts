import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('unified gulumen assistant wiring', () => {
  it('shop chat routes through gulumen assistant core', () => {
    const chat = readFileSync(join(process.cwd(), 'src/app/api/chat/route.ts'), 'utf-8')
    expect(chat).toContain('runGulumenAssistantChat')
    expect(chat).not.toContain('OPENAI_API_URL')
  })

  it('auction vision injects assistant knowledge appendix', () => {
    const vision = readFileSync(join(process.cwd(), 'src/lib/auction-listing-vision.ts'), 'utf-8')
    expect(vision).toContain('buildGulumenVisionPromptAppendix')
  })
})