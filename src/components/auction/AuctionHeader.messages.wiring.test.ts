import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('AuctionHeader messages entry', () => {
  it('places messages link between wishlist and notifications', () => {
    const src = readFileSync(join(process.cwd(), 'src/components/auction/AuctionHeader.tsx'), 'utf-8')
    const wish = src.indexOf('WishlistNavLink')
    const msgs = src.indexOf('AuctionMessagesNavLink')
    const bell = src.indexOf('profil/aukcio/ertesitesek')
    expect(wish).toBeGreaterThan(0)
    expect(msgs).toBeGreaterThan(wish)
    expect(bell).toBeGreaterThan(msgs)
  })
})