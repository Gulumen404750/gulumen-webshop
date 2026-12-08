import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('AuctionListingCard seller row', () => {
  const card = readFileSync(join(process.cwd(), 'src/components/auction/AuctionListingCard.tsx'), 'utf-8')
  const catalog = readFileSync(join(process.cwd(), 'src/lib/auction-catalog.ts'), 'utf-8')

  it('shows Eladó link under title, not under price', () => {
    expect(card).toContain('Eladó: ')
    expect(card).toContain('/auction/seller/')
    expect(card).not.toMatch(/bidCount[\s\S]{0,120}listing\.sellerName/)
    const titleIdx = card.indexOf('listing.title')
    const eladoIdx = card.indexOf('Eladó:')
    const priceIdx = card.indexOf('<AuctionMoneyLine')
    expect(eladoIdx).toBeGreaterThan(titleIdx)
    expect(eladoIdx).toBeLessThan(priceIdx)
  })

  it('catalog resolves seller from stored relation', () => {
    expect(catalog).toContain('resolveAuctionCardSeller')
    expect(catalog).toContain('findAuctionListingsWithUnresolvedSeller')
  })
})