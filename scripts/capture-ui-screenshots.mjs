import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const base = process.env.SCREENSHOT_BASE_URL || 'http://127.0.0.1:3099'
const outDir = process.env.SCREENSHOT_OUT || '/opt/cursor/artifacts'

await mkdir(outDir, { recursive: true })

const responsiveWidths = [320, 360, 390, 430, 768, 1024, 1440, 1920]

const extraPages = [
  ['/auction/create', 'auction-wizard-desktop-1440.png', 1440],
  ['/auction/search', 'auction-search-desktop-1440.png', 1440],
]

async function setTheme(page, dark) {
  await page.goto(`${base}/shop`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.evaluate((isDark) => {
    localStorage.setItem('gulumen-theme', isDark ? 'dark' : 'light')
    document.documentElement.classList.toggle('dark', isDark)
  }, dark)
}

const browser = await chromium.launch()

for (const channel of ['shop', 'auction']) {
  const path = channel === 'shop' ? '/shop' : '/auction'
  for (const w of responsiveWidths) {
    const h = w < 768 ? 844 : 900
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      isMobile: w < 768,
    })
    const page = await ctx.newPage()
    await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.evaluate(() =>
      Promise.all(
        Array.from(document.images)
          .filter((img) => !img.complete)
          .map(
            (img) =>
              new Promise((resolve) => {
                img.onload = img.onerror = resolve
              })
          )
      )
    )
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${outDir}/${channel}-channel-${w}px-light.png` })
    await page.close()
    await ctx.close()
  }
}

for (const [path, file, w] of extraPages) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } })
  const page = await ctx.newPage()
  await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.screenshot({ path: `${outDir}/${file}` })
  await page.close()
  await ctx.close()
}

const darkCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const darkPage = await darkCtx.newPage()
await setTheme(darkPage, true)
for (const [path, name] of [
  ['/shop', 'shop-channel-1440px-dark.png'],
  ['/auction', 'auction-channel-1440px-dark.png'],
]) {
  await darkPage.goto(`${base}${path}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await darkPage.screenshot({ path: `${outDir}/${name}` })
}
await darkPage.close()
await darkCtx.close()

await browser.close()
console.log('screenshots written to', outDir)