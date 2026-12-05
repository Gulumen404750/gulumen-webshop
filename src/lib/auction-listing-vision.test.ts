import { describe, expect, it } from 'vitest'
import { matchColorIdsFromText, matchMaterialsFromText } from '@/lib/auction-listing-taxonomy'

describe('auction listing vision helpers', () => {
  it('maps Hungarian color words to ids', () => {
    expect(matchColorIdsFromText(['fekete', 'bomber'])).toContain('black')
  })

  it('detects PU material hints', () => {
    const mats = matchMaterialsFromText(['Higgins női bomber', 'PU műbőr'])
    expect(mats).toContain('PU műbőr')
  })
})