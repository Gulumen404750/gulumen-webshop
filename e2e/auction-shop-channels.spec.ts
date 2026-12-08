import { test, expect } from '@playwright/test'

function e2eBootstrap() {
  return {
    addInitScript: async (page: import('@playwright/test').Page) => {
      await page.addInitScript(() => {
        localStorage.setItem('gulumen-theme', 'light')
        localStorage.setItem('gulumen-locale', 'hu')
        localStorage.setItem('gulumen-locale-mode', 'manual')
        sessionStorage.setItem('gulumen-deal-popup-closed', 'true')
      })
    },
  }
}

test.describe('Shop vs Auction channels', () => {
  test('shop catalog loads with channel switcher', async ({ page }) => {
    await e2eBootstrap().addInitScript(page)
    await page.goto('/shop')
    await expect(page.getByRole('tablist', { name: /Webshop és aukció váltó/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /WEBSHOP/i })).toHaveAttribute('aria-selected', 'true')
  })

  test('auction browse loads with channel switcher', async ({ page }) => {
    await e2eBootstrap().addInitScript(page)
    await page.goto('/auction')
    await expect(page.getByRole('tablist', { name: /Webshop és aukció váltó/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /AUKCIÓ/i })).toHaveAttribute('aria-selected', 'true')
  })

  test('auction create wizard first step visible', async ({ page }) => {
    await e2eBootstrap().addInitScript(page)
    await page.goto('/auction/create')
    await expect(page.getByText('1. Fotók')).toBeVisible()
  })

  test('switcher navigates shop to auction in one click', async ({ page }) => {
    await e2eBootstrap().addInitScript(page)
    await page.goto('/shop')
    await page.getByRole('tab', { name: /AUKCIÓ/i }).click()
    await expect(page).toHaveURL(/\/auction/)
  })
})