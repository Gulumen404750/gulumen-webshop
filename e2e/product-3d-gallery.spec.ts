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

test('approved 3D hero and still are independently selectable; reduced motion and error fallback', async ({ page }) => {
  await prepareHungarianPage(page)
  await mockViewer(page)
  await page.goto('/termek/noveny-kotozo')
  await dismissDealPopup(page)
  const hero = page.getByTestId('product-gallery-3d')
  const model = page.locator('model-viewer').first()
  await expect(hero).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-model-state="ready"]').first()).toBeVisible()
  await expect(model).toHaveAttribute('auto-rotate', '')
  await model.evaluate((el) => { el.dataset.identity = 'unchanged'; el.setAttribute('camera-orbit', '10deg 50deg 1m') })
  await page.getByTestId('product-gallery-photo-0').click()
  await expect(hero).toHaveAttribute('aria-pressed', 'false')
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
