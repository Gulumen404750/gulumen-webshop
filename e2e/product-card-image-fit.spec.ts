import { test, expect } from '@playwright/test'
import { prepareHungarianPage, dismissDealPopup } from './helpers'

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  test(`product cards preserve full still-image framing at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await prepareHungarianPage(page)
    await page.goto('/shop')
    await dismissDealPopup(page)
    const cards = page.locator('[data-product-card-media]')
    await expect(cards.first()).toBeVisible()
    for (const card of await cards.all().then((items) => items.slice(0, 3))) {
      const safe = card.locator('[data-product-card-safe-area]')
      const img = safe.locator('img').first()
      await expect(img).toBeVisible()
      await expect(img).toHaveCSS('object-fit', 'contain')
      const geometry = await safe.evaluate((el) => {
        const outer = el.parentElement!.getBoundingClientRect()
        const inner = el.getBoundingClientRect()
        return { left: (inner.left - outer.left) / outer.width, right: (outer.right - inner.right) / outer.width, top: (inner.top - outer.top) / outer.height, bottom: (outer.bottom - inner.bottom) / outer.height }
      })
      for (const margin of Object.values(geometry)) expect(margin).toBeCloseTo(0.05, 2)
    }
    const firstLink = cards.first().locator('xpath=ancestor::a')
    await expect(firstLink).toHaveAttribute('href', /\/termek\//)
    await expect(firstLink.getByRole('button').first()).toBeVisible()
  })
}
