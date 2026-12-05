import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction mobile header layout wiring', () => {
  const header = readFileSync(join(process.cwd(), 'src/components/auction/AuctionHeader.tsx'), 'utf-8')
  const shell = readFileSync(join(process.cwd(), 'src/components/auction/AuctionMainShell.tsx'), 'utf-8')
  const profilLayout = readFileSync(join(process.cwd(), 'src/app/profil/aukcio/layout.tsx'), 'utf-8')
  const auctionLayout = readFileSync(join(process.cwd(), 'src/app/auction/layout.tsx'), 'utf-8')

  it('profiles and auction routes share AuctionMainShell padding', () => {
    expect(auctionLayout).toContain('AuctionChannelChrome')
    expect(profilLayout).toContain('AuctionChannelChrome')
    expect(shell).toContain('pt-[var(--site-header-height)]')
    expect(shell).toContain('--auction-tab-bar-height')
  })

  it('header syncs height and collapses beta/search on scroll', () => {
    expect(header).toContain('useSyncSiteHeaderHeight')
    expect(header).toContain('setCompact')
    expect(header).not.toContain('backdrop-blur-md')
  })
})