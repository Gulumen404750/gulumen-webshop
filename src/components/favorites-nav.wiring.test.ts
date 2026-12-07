import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('favorites nav wiring', () => {
  it('auction header links to kedvencek auction tab', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/auction/AuctionHeader.tsx'), 'utf-8')
    expect(src).toContain('WishlistNavLink')
    expect(src).toContain('tab="auction"')
    expect(src).toContain("wishlistPageHref('auction')")
  })

  it('shop header wishlist uses shop tab query on mobile', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/Header.tsx'), 'utf-8')
    expect(src).toContain('/kedvencek?tab=shop')
  })

  it('WishlistNavLink routes by tab', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/WishlistNavLink.tsx'), 'utf-8')
    expect(src).toContain('wishlistPageHref(tab)')
  })
})