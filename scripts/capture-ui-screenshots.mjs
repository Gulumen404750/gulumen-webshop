import { chromium } from 'playwright'

const base = process.env.SCREENSHOT_BASE_URL || 'http://127.0.0.1:3099'
const outDir = process.env.SCREENSHOT_OUT || '/opt/cursor/artifacts'

const pages = [
  ['/shop', 'shop-channel-desktop-1440.png'],
  ['/auction', 'auction-channel-desktop-1440.png'],
  ['/auction/create', 'auction-wizard-desktop.png'],
  ['/auction/search', 'auction-search-desktop.png'],
]

const mobilePages = [
  ['/shop', 'shop-channel-mobile-390.png'],
  ['/auction', 'auction-channel-mobile-390.png'],
  ['/auction/create', 'auction-wizard-mobile-390.png'],
]

const widths = [
  { w: 320, h: 640, path: '/shop', file: 'shop-channel-320.png' },
  { w: 768, path: '/auction', file: 'auction-channel-768.png' },
  { w: 1920, path: '/auction', file: 'auction-channel-1920.png' },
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

for (const cfg of widths) {
  const ctx = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h ?? 900 } })
  const p = await ctx.newPage()
  await p.goto(`${base}${cfg.path}`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await p.screenshot({ path: `${outDir}/${cfg.file}` })
  await p.close()
  await ctx.close()
}

await browser.close()
console.log('screenshots written to', outDir)