import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('auction theme wiring', () => {
  const auctionHeader = readFileSync(
    join(process.cwd(), 'src/components/auction/AuctionHeader.tsx'),
    'utf-8'
  )
  const tabBar = readFileSync(
    join(process.cwd(), 'src/components/auction/AuctionMobileTabBar.tsx'),
    'utf-8'
  )
  const menu = readFileSync(join(process.cwd(), 'src/components/ThemePreferenceMenu.tsx'), 'utf-8')

  it('uses shared ThemePreferenceMenu with light/dark/system', () => {
    expect(auctionHeader).toContain('ThemePreferenceMenu')
    expect(auctionHeader).toContain("variant=\"list\"")
    expect(auctionHeader).toContain("variant=\"popover\"")
    expect(menu).toContain("'themeChooser.light'")
    expect(menu).toContain("'themeChooser.system'")
    expect(menu).toContain('setPreference')
  })

  it('opaque bottom tab bar in light and dark', () => {
    expect(tabBar).toContain('bg-[var(--card-bg)]')
    expect(tabBar).not.toContain('bg-[var(--background)]/95')
    expect(tabBar).toContain('dark:bg-[#0c1222]')
  })
})