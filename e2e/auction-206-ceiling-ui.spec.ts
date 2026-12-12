/**
 * #206 bővített QA – 1600 plafon / 1700 ellenlicit, UI élő frissítés (~2 s poll), piszkozat.
 * Futtatás: PLAYWRIGHT_BASE_URL + qa-live-bid-lab/state.json (npm run qa:live-bid-lab:reset előtte).
 */
import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { dismissDealPopup, loginUser, prepareHungarianPage } from './helpers'
import { QA_LAB_EMAILS, QA_LAB_PASSWORD } from '../src/lib/qa-live-bid-lab-constants'

const POLL_UI_MAX_MS = 5500

type LabState = { listingId: string; auctionUrlPath: string }

function loadLabState(): LabState {
  const path = join(process.cwd(), 'qa-live-bid-lab', 'state.json')
  if (!existsSync(path)) throw new Error(`Hiányzik ${path}`)
  return JSON.parse(readFileSync(path, 'utf8')) as LabState
}

function priceCell(page: Page) {
  return page.locator('dt', { hasText: 'Kikiáltási / aktuális ár' }).locator('xpath=following-sibling::dd[1]')
}

function bidCountCell(page: Page) {
  return page.locator('dt', { hasText: 'Licitok' }).locator('xpath=following-sibling::dd[1]')
}

async function waitForUiText(
  page: Page,
  locator: ReturnType<typeof priceCell>,
  matcher: RegExp,
  sinceMs: number
): Promise<number> {
  const deadline = sinceMs + POLL_UI_MAX_MS
  while (Date.now() < deadline) {
    const text = (await locator.textContent()) ?? ''
    if (matcher.test(text)) return Date.now() - sinceMs
    await page.waitForTimeout(150)
  }
  throw new Error(`UI timeout; last="${await locator.textContent()}"`)
}

async function loginBuyer(ctx: BrowserContext, email: string): Promise<Page> {
  const page = await ctx.newPage()
  await loginUser(page, email, QA_LAB_PASSWORD)
  return page
}

async function placeManualBid(page: Page, amount: number): Promise<void> {
  await page.getByLabel(/Kézi licit/i).fill(String(amount))
  const res = page.waitForResponse((r) => r.url().includes('/bids') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Licitálok' }).click()
  expect((await res).ok()).toBeTruthy()
}

test.describe('#206 plafon 1600 + UI élő poll', () => {
  test('staging/labor – production build környezetben', async ({ browser, baseURL }) => {
    test.setTimeout(180_000)
    test.skip(!baseURL, 'PLAYWRIGHT_BASE_URL kötelező')

    const { auctionUrlPath, listingId } = loadLabState()
    const ctxA = await browser.newContext()
    const ctxB = await browser.newContext()
    const pageA = await loginBuyer(ctxA, QA_LAB_EMAILS.buyerA)
    const pageB = await loginBuyer(ctxB, QA_LAB_EMAILS.buyerB)

    const log: string[] = []
    const note = (line: string) => {
      log.push(line)
      // eslint-disable-next-line no-console
      console.log(`[qa206-ui] ${line}`)
    }

    await pageA.goto(auctionUrlPath)
    await pageB.goto(auctionUrlPath)
    await dismissDealPopup(pageA)
    await dismissDealPopup(pageB)

    await placeManualBid(pageA, 1000)
    await pageA.getByLabel(/Automatikus maximum/i).fill('1600')
    const proxyRes = pageA.waitForResponse(
      (r) => r.url().includes('/proxy') && r.request().method() === 'PUT'
    )
    await pageA.getByRole('button', { name: 'Robot beállítása' }).click()
    expect((await proxyRes).ok()).toBeTruthy()

    await placeManualBid(pageB, 1500)
    await pageA.waitForTimeout(800)
    await expect(priceCell(pageA)).toContainText(/1\s*600/)
    await expect(pageA.getByText('Te vezetsz ezen az aukción.')).toBeVisible()
    note('1 PASS – A vezet 1600 Ft-on, plafon 1600 mentve (ár nem ment 1600 fölé proxy-only miatt korábban)')

    const liveB = await pageB.evaluate(async (id) => {
      const r = await fetch(`/api/auction/listings/${id}/live`, { credentials: 'include' })
      return r.json()
    }, listingId)
    expect(liveB.viewer?.autoBidMaxHuf ?? null).toBeNull()
    note('2 PASS – B /live nem látja A plafonját')

    await pageA.getByLabel(/Automatikus maximum/i).click()
    await pageA.getByLabel(/Automatikus maximum/i).fill('')
    await pageA.getByLabel(/Automatikus maximum/i).fill('1800')

    const priceBefore = await priceCell(pageB).textContent()
    const bidsBefore = await bidCountCell(pageB).textContent()
    const t0 = Date.now()
    await placeManualBid(pageB, 1700)

    const uiBMs = await waitForUiText(pageB, priceCell(pageB), /1\s*700/, t0)
    const bidsBMs = await waitForUiText(pageB, bidCountCell(pageB), /[3-9]|\d{2,}/, t0)
    const uiAMs = await waitForUiText(pageA, priceCell(pageA), /1\s*700/, t0)

    await expect(pageB.getByText('Te vezetsz ezen az aukción.')).toBeVisible({ timeout: POLL_UI_MAX_MS })
    await expect(pageA.getByText('Túllicitáltak – nem te vagy a vezető.')).toBeVisible({
      timeout: POLL_UI_MAX_MS,
    })

    note(
      `3 PASS – 1700 Ft licit után robot nem lépte át 1600-at: B UI ár ${uiBMs} ms, A UI ár ${uiAMs} ms (előtte: ${priceBefore}, licitek: ${bidsBefore}→váltás ${bidsBMs} ms)`
    )

    await pageA.waitForTimeout(POLL_UI_MAX_MS)
    const draftVal = await pageA.getByLabel(/Automatikus maximum/i).inputValue()
    expect(draftVal).toBe('1800')
    const liveA = await pageA.evaluate(async (id) => {
      const r = await fetch(`/api/auction/listings/${id}/live`, { credentials: 'include' })
      return r.json()
    }, listingId)
    expect(liveA.viewer?.autoBidMaxHuf).toBe(1600)
    note(`4 PASS – piszkozat 1800 megmaradt poll alatt; mentett plafon 1600`)

    expect(uiBMs).toBeLessThanOrEqual(POLL_UI_MAX_MS)
    expect(uiAMs).toBeLessThanOrEqual(POLL_UI_MAX_MS)

    await ctxA.close()
    await ctxB.close()
  })
})