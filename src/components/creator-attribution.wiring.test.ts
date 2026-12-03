import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import hu from '@/i18n/translations/hu.json'

describe('creator attribution storefront wiring', () => {
  it('CreatorAttributionBadge is purple star with gold check and accessible label', () => {
    const badge = readFileSync(join(process.cwd(), 'src/components/CreatorAttributionBadge.tsx'), 'utf-8')
    expect(badge).toMatch(/fill="#7C3AED"/)
    expect(badge).toMatch(/stroke="#EAB308"/)
    expect(badge).toMatch(/aria-label=\{label\}/)
    expect(badge).toMatch(/title=\{label\}/)
    expect(badge).not.toMatch(/requiresCreatorAttribution/)
  })

  it('ProductCard shows badge top-right only when requiresCreatorAttribution', () => {
    const card = readFileSync(join(process.cwd(), 'src/components/ProductCard.tsx'), 'utf-8')
    expect(card).toMatch(/CreatorAttributionBadge/)
    expect(card).toMatch(/product\.requiresCreatorAttribution === true/)
    expect(card).toMatch(/absolute top-3 right-3 z-20/)
    expect(card).toMatch(/product\.creatorAttributionBadgeLabel/)
    expect(card).toMatch(/\{showCreatorAttribution &&/)
  })

  it('product page main photo shows the same badge gate', () => {
    const page = readFileSync(
      join(process.cwd(), 'src/app/termek/[slug]/ProductPageContent.tsx'),
      'utf-8'
    )
    expect(page).toMatch(/showCreatorAttribution/)
    expect(page).toMatch(/absolute top-3 right-3 z-20/)
  })

  it('ShopContent renders legend when any listed product requires attribution', () => {
    const shop = readFileSync(join(process.cwd(), 'src/components/ShopContent.tsx'), 'utf-8')
    expect(shop).toMatch(/CreatorAttributionLegend/)
    expect(shop).toMatch(/requiresCreatorAttribution === true/)
  })

  it('CreatorAttributionLegend renders the legend block with Hungarian i18n key', () => {
    const legend = readFileSync(join(process.cwd(), 'src/components/CreatorAttributionLegend.tsx'), 'utf-8')
    expect(legend).toMatch(/product\.creatorAttributionLegend/)
    expect(legend).toMatch(/data-testid="creator-attribution-legend"/)
  })

  it('Hungarian legend copy matches specification', () => {
    expect(hu.product.creatorAttributionLegend).toBe(
      'Ez a lila csillag azt jelenti, hogy a tervezőt / alkotót fel kell tüntetni.'
    )
    expect(hu.product.creatorAttributionBadgeLabel).toBe('A tervezőt / alkotót fel kell tüntetni')
  })
})