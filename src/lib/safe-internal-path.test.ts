import { describe, expect, it } from 'vitest'
import { safeInternalPath } from './safe-internal-path'

describe('safeInternalPath', () => {
  it('keeps same-origin relative paths', () => {
    expect(safeInternalPath('/kosar?x=1', '/')).toBe('/kosar?x=1')
  })

  it('falls back for empty or hostile values', () => {
    expect(safeInternalPath(null, '/profil')).toBe('/profil')
    expect(safeInternalPath('https://evil.test/x', '/')).toBe('/')
  })
})
