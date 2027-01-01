import { test, expect, type BrowserContext, type Page } from '@playwright/test'
import { readFileSync, existsSync } from 'fs'
import { join } from 'path'
import { dismissDealPopup, loginUser, prepareHungarianPage } from './helpers'
import { QA_LAB_EMAILS, QA_LAB_PASSWORD } from '../src/lib/qa-live-bid-lab-constants'

type LabState = {
  listingId: string
  auctionUrlPath: string
}

function loadLabState(): LabState {
  const path = join(process.cwd(), 'qa-live-bid-lab', 'state.json')
  if (!existsSync(path)) {
    throw new Error(`Hiányzik ${path} – futtasd: npm run qa:live-bid-lab:reset`)
  }
  return JSON.parse(readFileSync(path, 'utf8')) as LabState
}

type LivePayload = {
  currentPriceHuf: number
  bidCount: number
  minimumNextBidHuf: number
  version: number
  viewer: {
    isLeading?: boolean
    isOutbid?: boolean
    autoBidMaxHuf?: number | null
  } | null
}

async function fetchLive(page: Page, listingId: string): Promise<LivePayload> {
  return page.evaluate(async (id) => {
    const res = await fetch(`/api/auction/listings/${id}/live`, {
      credentials: 'include',
      cache: 'no-store',
    })
    if (!res.ok) throw new Error(`live ${res.status}`)
    return res.json()
  }, listingId)
}

async function waitForLiveChange(
  page: Page,
  listingId: string,
  predicate: (p: LivePayload) => boolean,
  timeoutMs = 8000
): Promise<{ payload: LivePayload; elapsedMs: number }> {
  const start = Date.now()
  let last: LivePayload | null = null
  while (Date.now() - start < timeoutMs) {
    last = await fetchLive(page, listingId)
    if (predicate(last)) {
      return { payload: last, elapsedMs: Date.now() - start }
    }
    await page.waitForTimeout(400)
  }
  throw new Error(`live poll timeout after ${timeoutMs}ms; last=${JSON.stringify(last)}`)
}

async function loginBuyer(context: BrowserContext, email: string): Promise<Page> {
  const page = await context.newPage()
  await loginUser(page, email, QA_LAB_PASSWORD)
  return page
}

test.describe('#206 QA labor – kétfiókos élő licit', () => {
  test('vevő A/B – robotplafon, élő frissítés, piszkozat', async ({ browser }) => {
    test.setTimeout(120_000)
    const { listingId, auctionUrlPath } = loadLabState()

    const contextA = await browser.newContext()
    const contextB = await browser.newContext()

    const pageA = await loginBuyer(contextA, QA_LAB_EMAILS.buyerA)
    const pageB = await loginBuyer(contextB, QA_LAB_EMAILS.buyerB)

    await prepareHungarianPage(pageA)
    await prepareHungarianPage(pageB)

    const results: Array<{ step: string; pass: boolean; detail: string }> = []

    const log = (step: string, pass: boolean, detail: string) => {
      results.push({ step, pass, detail })
      // eslint-disable-next-line no-console
      console.log(`[qa206] ${pass ? 'PASS' : 'FAIL'} ${step}: ${detail}`)
    }

    await pageA.goto(auctionUrlPath)
    await pageB.goto(auctionUrlPath)
    await dismissDealPopup(pageA)
    await dismissDealPopup(pageB)

  // 1a – A vezet 1000 Ft licittel
    await pageA.getByLabel(/Kézi licit/i).fill('1000')
    const bidResA = pageA.waitForResponse(
      (r) => r.url().includes('/bids') && r.request().method() === 'POST'
    )
    await pageA.getByRole('button', { name: 'Licitálok' }).click()
    const bidA = await bidResA
    expect(bidA.ok()).toBeTruthy()
    const liveAfterBidA = await waitForLiveChange(
      pageA,
      listingId,
      (p) => p.currentPriceHuf === 1000 && p.bidCount >= 1
    )
    log(
      '1a A licit 1000 Ft',
      liveAfterBidA.payload.currentPriceHuf === 1000,
      `${liveAfterBidA.elapsedMs} ms alatt live price=${liveAfterBidA.payload.currentPriceHuf}`
    )

    // 1b – robot 1600, ár nem emelkedik
    const priceBeforeProxy = (await fetchLive(pageA, listingId)).currentPriceHuf
    await pageA.getByLabel(/Automatikus maximum/i).click()
    await pageA.getByLabel(/Automatikus maximum/i).fill('1600')
    const proxyRes = pageA.waitForResponse(
      (r) => r.url().includes('/proxy') && r.request().method() === 'PUT'
    )
    await pageA.getByRole('button', { name: 'Robot beállítása' }).click()
    const proxyA = await proxyRes
    expect(proxyA.ok()).toBeTruthy()
    await pageA.waitForTimeout(500)
    const liveAfterProxy = await fetchLive(pageA, listingId)
    const proxyOk =
      liveAfterProxy.currentPriceHuf === priceBeforeProxy &&
      liveAfterProxy.viewer?.autoBidMaxHuf === 1600
    log(
      '1b robot 1600 Ft proxy-only',
      proxyOk,
      `ár ${liveAfterProxy.currentPriceHuf} (volt ${priceBeforeProxy}), savedMax=${liveAfterProxy.viewer?.autoBidMaxHuf}`
    )

    const liveBAfterA = await fetchLive(pageB, listingId)
    const bSeesNoPlafon =
      liveBAfterA.viewer?.autoBidMaxHuf == null &&
      !(await pageB.getByText(/Automatikus maximumod \(csak neked látszik\)/).isVisible().catch(() => false))
    log(
      '1c B nem látja A plafonját (API+UI)',
      bSeesNoPlafon,
      `B viewer.autoBidMaxHuf=${liveBAfterA.viewer?.autoBidMaxHuf ?? 'null'}`
    )

    // 2 – B licitál, mindkét ablak frissül
    const versionBefore = liveBAfterA.version
    await pageB.getByLabel(/Kézi licit/i).fill(String(liveBAfterA.minimumNextBidHuf))
    const bidResB = pageB.waitForResponse(
      (r) => r.url().includes('/bids') && r.request().method() === 'POST'
    )
    await pageB.getByRole('button', { name: 'Licitálok' }).click()
    expect((await bidResB).ok()).toBeTruthy()

    const [liveB, liveA] = await Promise.all([
      waitForLiveChange(pageB, listingId, (p) => p.version > versionBefore && p.bidCount >= 2),
      waitForLiveChange(pageA, listingId, (p) => p.version > versionBefore && p.bidCount >= 2),
    ])
    const robotReacted = liveA.payload.currentPriceHuf <= 1600 && liveA.payload.currentPriceHuf > 1000
    log(
      '2a B licit → élő frissítés',
      liveB.elapsedMs <= 8000 && liveA.elapsedMs <= 8000,
      `B ${liveB.elapsedMs}ms, A ${liveA.elapsedMs}ms; price=${liveA.payload.currentPriceHuf}, bids=${liveA.payload.bidCount}`
    )
    log(
      '2b robot nem lépi át 1600 Ft-ot',
      robotReacted,
      `currentPrice=${liveA.payload.currentPriceHuf}`
    )

    // 3 – A piszkozat törlés + 1800 gépelés, B újabb licit
    await pageA.getByLabel(/Automatikus maximum/i).click()
    await pageA.getByLabel(/Automatikus maximum/i).fill('')
    await pageA.getByLabel(/Automatikus maximum/i).fill('1800')
    const draftValue = await pageA.getByLabel(/Automatikus maximum/i).inputValue()
    log('3a A mező 1800 piszkozat', draftValue === '1800', `input="${draftValue}"`)

    const minForB = (await fetchLive(pageB, listingId)).minimumNextBidHuf
    await pageB.getByLabel(/Kézi licit/i).fill(String(minForB))
    const bidResB2 = pageB.waitForResponse(
      (r) => r.url().includes('/bids') && r.request().method() === 'POST'
    )
    await pageB.getByRole('button', { name: 'Licitálok' }).click()
    expect((await bidResB2).ok()).toBeTruthy()

    await pageA.waitForTimeout(2500)
    const draftAfterPoll = await pageA.getByLabel(/Automatikus maximum/i).inputValue()
    const liveAAfter = await fetchLive(pageA, listingId)
    const draftOk = draftAfterPoll === '1800'
    const savedStill1600 = liveAAfter.viewer?.autoBidMaxHuf === 1600
    log(
      '3b poll alatt piszkozat megmarad',
      draftOk,
      `mező="${draftAfterPoll}"`
    )
    log(
      '3c mentett plafon 1600 marad',
      savedStill1600,
      `viewer.autoBidMaxHuf=${liveAAfter.viewer?.autoBidMaxHuf}`
    )

    const failed = results.filter((r) => !r.pass)
    expect(failed, `Hibás lépések: ${JSON.stringify(failed)}`).toHaveLength(0)

    await contextA.close()
    await contextB.close()
  })
})