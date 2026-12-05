import { test, expect } from '@playwright/test'

test.describe('Shop vs Auction channels', () => {
  test('shop catalog loads', async ({ page }) => {
    await page.goto('/shop')
    await expect(page.getByRole('navigation', { name: /Shop/i })).toBeVisible()
  })

  test('auction browse loads', async ({ page }) => {
    await page.goto('/auction')
    await expect(page.getByRole('heading', { name: /Aukció/i })).toBeVisible()
  })

  test('auction create form visible', async ({ page }) => {
    await page.goto('/auction/create')
    await expect(page.getByLabel(/Cím/i)).toBeVisible()
  })
})