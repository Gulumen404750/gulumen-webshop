import { test, expect } from '@playwright/test'
import { prepareHungarianPage, dismissDealPopup } from './helpers'

const original = [
  { productId: '3d-1', qty: 1, name: 'Növény kötöző', priceHuf: 2490 },
  { productId: 'deleted-old-id', qty: 1, name: 'Régi törölt termék', priceHuf: 1500, options: { colorName: 'Kék' } },
  { productId: 'deleted-old-id', qty: 2, name: 'Régi törölt termék', priceHuf: 1500, options: { colorName: 'Piros' } },
]

test('a stale cart is cleaned using the current product lookup, including every color variant', async ({ page }) => {
  await prepareHungarianPage(page)
  await page.addInitScript((items) => localStorage.setItem('gulumen-cart', JSON.stringify(items)), original)
  await page.goto('/kosar')
  await dismissDealPopup(page)
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('gulumen-cart') ?? '[]').map((item: { productId: string }) => item.productId))).toEqual(['3d-1'])
  await expect(page.getByText('Növény kötöző', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('Régi törölt termék')).toHaveCount(0)
})

test('temporary validation failure must not clear a persisted cart', async ({ page }) => {
  await prepareHungarianPage(page)
  await page.addInitScript((items) => localStorage.setItem('gulumen-cart', JSON.stringify(items)), original)
  await page.route('**/api/cart/validate', (route) => route.fulfill({ status: 503, json: { error: 'DB unavailable' } }))
  const checked = page.waitForResponse((response) => response.url().endsWith('/api/cart/validate'))
  await page.goto('/kosar')
  await checked
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem('gulumen-cart') ?? '[]').map((item: { productId: string }) => item.productId))).toEqual(['3d-1', 'deleted-old-id', 'deleted-old-id'])
})
