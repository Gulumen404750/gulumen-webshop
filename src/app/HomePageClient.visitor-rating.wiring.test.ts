import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('home visitor rating section', () => {
  it('keeps public reviews visible and mounts site rating under them', () => {
    const src = readFileSync(join(process.cwd(), 'src/app/HomePageClient.tsx'), 'utf-8')
    expect(src).toContain('home.reviewsTitle')
    expect(src).toMatch(/reviews\.map/)
    expect(src).toContain('<VisitorStarRating variant="site" />')
  })
})