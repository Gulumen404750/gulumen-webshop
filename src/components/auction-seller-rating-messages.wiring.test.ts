import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction seller rating and messaging wiring', () => {
  const listingPage = readFileSync(join(process.cwd(), 'src/app/auction/[id]/page.tsx'), 'utf-8')
  const ordersPage = readFileSync(join(process.cwd(), 'src/app/profil/aukcio/vasarlas/page.tsx'), 'utf-8')

  it('listing detail has no generic SellerRatingForm', () => {
    expect(listingPage).not.toContain('SellerRatingForm')
    expect(listingPage).toContain('/auction/seller/')
    expect(listingPage).toContain('AuctionSellerMessageButton')
  })

  it('buyer orders use order-scoped rating section', () => {
    expect(ordersPage).toContain('AuctionOrderRatingSection')
    expect(ordersPage).not.toContain('SellerRatingForm')
  })
})