import { describe, expect, it } from 'vitest'

function storageWarningLevel(percent: number) {
  const out: string[] = []
  if (percent >= 70) out.push('warn70')
  if (percent >= 85) out.push('warn85')
  if (percent >= 95) out.push('critical95')
  return out
}

describe('storage warning thresholds', () => {
  it('triggers 70/85/95 levels', () => {
    expect(storageWarningLevel(50)).toEqual([])
    expect(storageWarningLevel(70)).toEqual(['warn70'])
    expect(storageWarningLevel(85)).toEqual(['warn70', 'warn85'])
    expect(storageWarningLevel(95)).toEqual(['warn70', 'warn85', 'critical95'])
  })
})