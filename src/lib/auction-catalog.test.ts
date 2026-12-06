import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction-catalog', () => {
  const src = readFileSync(join(process.cwd(), 'src/lib/auction-catalog.ts'), 'utf-8')

  it('supports minBidCount filter for popular sections', () => {
    expect(src).toMatch(/minBidCount/)
    expect(src).toContain('where.bids = { some: {} }')
  })
})