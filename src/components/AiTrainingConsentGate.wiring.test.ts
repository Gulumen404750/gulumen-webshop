import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'

describe('AiTrainingConsentGate wiring', () => {
  it('is mounted from root layout after registration gate', () => {
    const layout = readFileSync(join(process.cwd(), 'src/app/layout.tsx'), 'utf-8')
    expect(layout).toMatch(/AiTrainingConsentGate/)
    expect(layout).toMatch(/NewUserConsentGate/)
    const iReg = layout.indexOf('NewUserConsentGate')
    const iAi = layout.indexOf('AiTrainingConsentGate')
    expect(iReg).toBeGreaterThan(-1)
    expect(iAi).toBeGreaterThan(iReg)
  })
})