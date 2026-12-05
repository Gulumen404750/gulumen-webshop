import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'

describe('shop category dropdown wiring', () => {
  const shop = readFileSync(join(process.cwd(), 'src/components/ShopContent.tsx'), 'utf-8')
  const dropdown = readFileSync(join(process.cwd(), 'src/components/ShopCategoryDropdown.tsx'), 'utf-8')

  it('does not render channel nav or emoji category chip row', () => {
    expect(shop).not.toContain('ShopChannelNav')
    expect(shop).not.toContain('show3DTabs')
    expect(shop).not.toContain('threeDSubcategories.map')
  })

  it('defaults to full purchasable catalog', () => {
    expect(shop).toContain('getMaxQty(p) > 0')
    expect(shop).toMatch(/if \(!selectedCategorySlug\) return catalogProducts/)
  })

  it('uses compact dropdown with lucide icons', () => {
    expect(shop).toContain('ShopCategoryDropdown')
    expect(dropdown).toContain('getShopCategoryIcon')
    expect(dropdown).not.toMatch(/sub\.icon/)
  })
})