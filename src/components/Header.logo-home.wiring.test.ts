import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('header logo navigates to Gulumen home', () => {
  it('shop and auction headers use GulumenHomeLogoLink', () => {
    const header = readFileSync(join(process.cwd(), 'src/components/Header.tsx'), 'utf-8')
    const auction = readFileSync(join(process.cwd(), 'src/components/auction/AuctionHeader.tsx'), 'utf-8')
    expect(header).toMatch(/GulumenHomeLogoLink/)
    expect(header).not.toMatch(/href="\/shop"[\s\S]*GulumenLogo/)
    expect(auction).toMatch(/GulumenHomeLogoLink/)
    expect(auction).not.toMatch(/<Link href="\/auction"[\s\S]*GulumenLogo/)
  })
})