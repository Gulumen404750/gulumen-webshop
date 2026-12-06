/**
 * Éles / helyi termékoldal galéria mérés (Playwright).
 * Usage: node scripts/measure-product-gallery.mjs [baseUrl] [slug]
 */
import { chromium, devices } from '@playwright/test'

const baseUrl = process.argv[2] ?? 'https://www.gulumen.com'
const slug = process.argv[3] ?? 'voronoj-mintas-zsebkendotarto'

const iPhone = devices['iPhone 13']

async function measure(viewportName, contextOptions) {
  const browser = await chromium.launch()
  const context = await browser.newContext(contextOptions)
  const page = await context.newPage()
  const url = `${baseUrl}/termek/${slug}`

  const imageEvents = []
  page.on('request', (req) => {
    const t = req.resourceType()
    const u = req.url()
    if (t === 'image' || u.includes('_next/image') || u.includes('b-cdn.net')) {
      imageEvents.push({ phase: 'request', url: u, at: Date.now() })
    }
  })
  page.on('response', async (res) => {
    const u = res.url()
    if (!u.includes('b-cdn.net') && !u.includes('_next/image')) return
    const headers = res.headers()
    imageEvents.push({
      phase: 'response',
      url: u,
      status: res.status(),
      at: Date.now(),
      cache: headers['cdn-cache'] || headers['cdn-cachedat'] || headers['age'] || '',
      len: headers['content-length'] || '',
    })
  })

  const navStart = Date.now()
  await page.goto(url, { waitUntil: 'domcontentloaded' })

  const main = page.locator('[data-product-gallery-main] img, div[class*="aspect-"] img.object-contain').first()
  await main.waitFor({ state: 'visible', timeout: 30_000 })
  const firstPaint = Date.now() - navStart

  const thumbs = page.locator('button[aria-pressed]')
  const thumbCount = await thumbs.count()
  const swapMs = []
  for (let i = 1; i < Math.min(thumbCount, 4); i++) {
    const clickAt = Date.now()
    await thumbs.nth(i).click()
    const needle = `-${i + 1}.webp`
    await page.waitForFunction(
      (part) => {
        const root = document.querySelector('[data-product-gallery-main]')
        const imgs = root
          ? [...root.querySelectorAll('img')]
          : [...document.querySelectorAll('div[class*="aspect-"] img.object-contain')]
        return imgs.some((img) => {
          if (!img.complete || img.naturalWidth <= 0) return false
          const op = parseFloat(getComputedStyle(img).opacity || '0')
          return op > 0.5 && img.src.includes(part)
        })
      },
      needle,
      { timeout: 15_000 }
    )
    swapMs.push(Date.now() - clickAt)
  }

  const rapidAt = Date.now()
  if (thumbCount >= 4) {
    await thumbs.nth(1).click()
    await thumbs.nth(2).click()
    await thumbs.nth(3).click()
    await page.waitForFunction(
      () => {
        const root = document.querySelector('[data-product-gallery-main]')
        const imgs = root
          ? [...root.querySelectorAll('img')]
          : [...document.querySelectorAll('div[class*="aspect-"] img.object-contain')]
        return imgs.some((img) => {
          if (!img.complete || img.naturalWidth <= 0) return false
          return parseFloat(getComputedStyle(img).opacity || '0') > 0.5
        })
      },
      { timeout: 15_000 }
    )
  }
  const rapidMs = Date.now() - rapidAt

  await browser.close()
  return {
    viewport: viewportName,
    slug,
    firstMainVisibleMs: firstPaint,
    thumbSwapsMs: swapMs,
    rapidThreeClickMs: rapidMs,
    imageEvents: imageEvents.slice(0, 40),
  }
}

const mobile = await measure('mobile', { ...iPhone, locale: 'hu-HU' })
const desktop = await measure('desktop', {
  viewport: { width: 1280, height: 800 },
  locale: 'hu-HU',
})

console.log(JSON.stringify({ mobile, desktop }, null, 2))