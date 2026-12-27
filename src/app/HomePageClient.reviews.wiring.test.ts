import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('homepage unverified reviews', () => {
  it('does not render the baked-in five-star testimonials', () => {
    const src = readFileSync(join(process.cwd(), 'src/app/HomePageClient.tsx'), 'utf-8')
    expect(src).not.toContain('home.review1name')
    expect(src).not.toContain('home.reviewsTitle')
    expect(src).not.toContain('Anna K.')
  })
})
