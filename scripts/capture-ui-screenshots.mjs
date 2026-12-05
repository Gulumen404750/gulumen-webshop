import { chromium } from 'playwright'

const base = process.env.SCREENSHOT_BASE_URL || 'http://127.0.0.1:3099'
const outDir = process.env.SCREENSHOT_OUT || '/opt/cursor/artifacts'

const pages = [
  ['/shop', 'shop-catalog-desktop.png'],
  ['/auction', 'auction-browse-desktop.png'],
  ['/auction/create', 'auction-create-desktop.png'],
  ['/profil/aukcio', 'account-auction-hub-desktop.png'],
]

const mobilePages = [
  ['/shop', 'shop-catalog-mobile.png'],
  ['/auction/create', 'auction-create-mobile.png'],
]

const browser = await chromium.launch()
const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } })
const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true })

for (const [path, file] of pages) {
  const p = await desktop.newPage()
  await p.goto(`${base}${path}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.screenshot({ path: `${outDir}/${file}` })
  await p.close()
}

for (const [path, file] of mobilePages) {
  const p = await mobile.newPage()
  await p.goto(`${base}${path}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.screenshot({ path: `${outDir}/${file}` })
  await p.close()
}

await browser.close()
console.log('screenshots written to', outDir)