import { test, expect } from '@playwright/test'
import { prepareHungarianPage, dismissDealPopup } from './helpers'

// A deterministic web-component double tests the shop gallery without CDN/network/GLB assets.
// Real model-viewer rendering is checked separately against a synthetic in-memory GLB.
async function mockViewer(page: import('@playwright/test').Page, fail = false) {
  await page.addInitScript(({ fail }) => {
    class MockViewer extends HTMLElement {
      static get observedAttributes() { return ['src'] }
      model = { materials: [{ pbrMetallicRoughness: {
        baseColorFactor: [1, 1, 1, 1],
        setBaseColorFactor: (value: string | number[]) => { this.dataset.materialColor = String(value) },
      } }] }
      attributeChangedCallback(name: string, _previous: string, value: string) {
        if (name === 'src' && value) queueMicrotask(() => this.dispatchEvent(new Event(fail ? 'error' : 'load')))
      }
      getFieldOfView() { return 35 }
      jumpCameraToGoal() {}
      resetTurntableRotation() {}
    }
    customElements.define('model-viewer', MockViewer)
  }, { fail })
}

test('photos first, 3D last; camera and photo index survive view and color switches', async ({ page }) => {
  await prepareHungarianPage(page)
  await mockViewer(page)
  await page.goto('/termek/noveny-kotozo')
  await dismissDealPopup(page)
  const hero = page.getByTestId('product-gallery-3d')
  const model = page.locator('model-viewer').first()
  await expect(hero).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('product-gallery-photo-0')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('product-photo-swipe')).toBeVisible()
  const thumbs = page.getByTestId('product-gallery-thumbnails').locator('button')
  const count = await thumbs.count()
  expect(await thumbs.evaluateAll(buttons => buttons.map(button => button.getAttribute('data-testid')))).toEqual([
    ...Array.from({ length: count - 1 }, (_, i) => `product-gallery-photo-${i}`), 'product-gallery-3d',
  ])
  // The hidden viewer loads asynchronously; the photo stays visible meanwhile.
  const readyViewer = page.locator('[data-model-mode="page"][data-model-state="ready"]')
  await expect(readyViewer).toBeAttached({ timeout: 60_000 })
  await hero.click()
  await expect(readyViewer).toBeVisible()
  // Legacy fixture has no verified first-photo registration; manual controls remain.
  await expect(model).not.toHaveAttribute('auto-rotate', '')
  await model.evaluate((el) => { el.dataset.identity = 'unchanged'; el.setAttribute('camera-orbit', '10deg 50deg 1m') })
  await page.getByTestId('product-gallery-photo-0').click()
  await expect(hero).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('product-photo-swipe')).toBeVisible()
  await hero.click()
  await expect(model).toHaveAttribute('data-identity', 'unchanged')
  await expect(model).toHaveAttribute('camera-orbit', '10deg 50deg 1m')
  const colorGroup = page.getByRole('radiogroup', { name: 'Szín' }).filter({ visible: true }).first()
  const alternate = colorGroup.getByRole('radio').nth(1)
  await alternate.click()
  await expect(hero).toHaveAttribute('aria-pressed', 'true')
  await expect(model).toHaveAttribute('data-identity', 'unchanged')
  await expect(model).toHaveAttribute('camera-orbit', '10deg 50deg 1m')
  const selectedHex = await alternate.locator('span[aria-hidden]').evaluate(el => {
    const rgb = getComputedStyle(el).backgroundColor.match(/\d+/g) ?? []
    return '#' + rgb.slice(0, 3).map(n => Number(n).toString(16).padStart(2, '0')).join('')
  })
  await expect(model).toHaveAttribute('data-material-color', selectedHex)
  const lastPhoto = page.getByTestId(`product-gallery-photo-${count - 2}`)
  await lastPhoto.click()
  await colorGroup.getByRole('radio').first().click()
  await expect(lastPhoto).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByTestId('product-photo-swipe')).toBeVisible()
  await hero.click()
  await expect(model).toHaveAttribute('data-identity', 'unchanged')
  await expect(model).toHaveAttribute('camera-orbit', '10deg 50deg 1m')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(model).not.toHaveAttribute('auto-rotate', '')
  await expect(page.getByTestId('product-gallery-ar')).toHaveCount(0)
})

test('failed model returns to still, no unverified AR action', async ({ page }) => {
  await prepareHungarianPage(page)
  await mockViewer(page, true)
  await page.goto('/termek/noveny-kotozo')
  await dismissDealPopup(page)
  await expect(page.getByTestId('product-photo-swipe')).toBeVisible()
  await expect(page.getByTestId('product-gallery-3d')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('model-viewer')).toHaveCount(0)
  await expect(page.getByTestId('product-gallery-ar')).toHaveCount(0)
})

test('unbound product does not create 3D viewer', async ({ page }) => {
  await prepareHungarianPage(page)
  await mockViewer(page)
  await page.goto('/termek/kabel-rendezo-klipsz')
  await dismissDealPopup(page)
  await expect(page.getByTestId('product-photo-swipe')).toBeVisible()
  await expect(page.getByTestId('product-gallery-3d')).toHaveCount(0)
  await expect(page.locator('model-viewer')).toHaveCount(0)
})


test('mobile uses discrete gallery dots and still swipe; desktop retains arrow navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await prepareHungarianPage(page)
  await mockViewer(page)
  await page.goto('/termek/noveny-kotozo')
  await dismissDealPopup(page)
  await expect(page.getByTestId('product-gallery-3d')).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByTestId('product-gallery-mobile-photo-0')).toHaveAttribute('aria-pressed', 'true')
  const dots = page.getByTestId('product-gallery-mobile-pager').locator('button')
  await expect(dots.first()).toHaveAttribute('data-testid', 'product-gallery-mobile-photo-0')
  await expect(dots.last()).toHaveAttribute('data-testid', 'product-gallery-mobile-model')
  await expect(page.getByTestId('product-gallery-prev')).toBeHidden()
  await expect(page.getByTestId('product-gallery-next')).toBeHidden()
  await expect(page.getByTestId('product-gallery-mobile-model')).toBeVisible()
  await page.getByTestId('product-gallery-mobile-photo-0').click()
  await expect(page.getByTestId('product-gallery-mobile-photo-0')).toHaveAttribute('aria-pressed', 'true')
  const photoCount = await dots.count() - 1
  for (let i = 0; i < photoCount; i++) {
    await expect(page.getByTestId(`product-gallery-mobile-photo-${i}`)).toHaveAttribute('aria-pressed', 'true')
    await page.getByTestId('product-photo-swipe').evaluate((el) => {
    const start = new Touch({ identifier: 1, target: el, clientX: 240, clientY: 100 })
    const end = new Touch({ identifier: 1, target: el, clientX: 120, clientY: 110 })
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [start], bubbles: true }))
      el.dispatchEvent(new TouchEvent('touchend', { changedTouches: [end], bubbles: true }))
    })
  }
  await expect(page.getByTestId('product-gallery-mobile-model')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('product-gallery-mobile-photo-0').click()
  await page.getByTestId('product-gallery-mobile-model').click()
  await expect(page.getByTestId('product-gallery-mobile-model')).toHaveAttribute('aria-pressed', 'true')
  await page.setViewportSize({ width: 1280, height: 900 })
  await expect(page.getByTestId('product-gallery-mobile-pager')).toBeHidden()
  await expect(page.getByTestId('product-gallery-next')).toBeVisible()
  await page.getByTestId('product-gallery-next').click()
  await expect(page.getByTestId('product-gallery-photo-0')).toHaveAttribute('aria-pressed', 'true')
})
