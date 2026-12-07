import { test, expect } from '@playwright/test'
import {
  uniqueEmail,
  registerUser,
  TEST_LIKE_PRODUCT_SLUG,
  prepareHungarianPage,
  dismissDealPopup,
} from './helpers'

test.describe('Kedvencek', () => {
  test('like toggle termékoldalon', async ({ page }) => {
    const email = uniqueEmail('likes')
    await registerUser(page, email)

    await prepareHungarianPage(page)
    await page.goto(`/termek/${TEST_LIKE_PRODUCT_SLUG}`)
    await dismissDealPopup(page)

    const likeButton = page.getByRole('button', { name: 'Kedvencekhez' })
    const unlikeButton = page.getByRole('button', { name: 'Eltávolítás a kedvencekből' })
    await expect(likeButton).toBeVisible()

    const likeResponse = page.waitForResponse(
      (res) => /\/api\/products\/[^/]+\/like$/.test(res.url()) && res.request().method() === 'POST' && res.ok(),
      { timeout: 20_000 }
    )
    await likeButton.click()
    await likeResponse

    await expect(unlikeButton).toBeVisible()

    const unlikeResponse = page.waitForResponse(
      (res) => /\/api\/products\/[^/]+\/like$/.test(res.url()) && res.request().method() === 'POST' && res.ok(),
      { timeout: 20_000 }
    )
    await unlikeButton.click()
    await unlikeResponse
    await expect(likeButton).toBeVisible()

    const likeAgainResponse = page.waitForResponse(
      (res) => /\/api\/products\/[^/]+\/like$/.test(res.url()) && res.request().method() === 'POST' && res.ok(),
      { timeout: 20_000 }
    )
    await likeButton.click()
    await likeAgainResponse

    await page.goto('/kedvencek')
    await expect(page.getByRole('heading', { name: 'Kedvencek' })).toBeVisible()
    await expect(page.getByText(/Kábel rendező klipsz/i).first()).toBeVisible({ timeout: 10_000 })
  })
})
