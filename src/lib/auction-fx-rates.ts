/**
 * Aukció megjelenítési pénznem – közös Frankfurter forrás (ECB), mint a webshop EUR árfolyam.
 * A böngésző CORS miatt a kliens a saját `/api/fx/auction-display` végpontot hívja.
 */
import { FALLBACK_HUF_PER_EUR } from '@/lib/euro-rate'

/** Frankfurter (frankfurter.dev) – szerveroldali lekérés. */
export const AUCTION_FRANKFURTER_URL =
  'https://api.frankfurter.dev/v1/latest?base=EUR&symbols=HUF,RON'

/** Hány RON = 1 EUR (Frankfurter). */
export const FALLBACK_RON_PER_EUR = 4.97

export type AuctionFxRates = {
  hufPerEur: number
  ronPerEur: number
  source: 'api' | 'fallback'
  date: string
}

let cachedRemote: AuctionFxRates | null = null
let cacheRemoteTime = 0
let cachedClient: AuctionFxRates | null = null
let cacheClientTime = 0
const CACHE_MS = 60 * 60 * 1000

function parseFrankfurterJson(data: unknown): AuctionFxRates {
  const body = data as { rates?: { HUF?: number; RON?: number }; date?: string }
  const hufPerEur = Number(body?.rates?.HUF)
  const ronPerEur = Number(body?.rates?.RON)
  if (!Number.isFinite(hufPerEur) || hufPerEur <= 0) throw new Error('invalid_huf')
  if (!Number.isFinite(ronPerEur) || ronPerEur <= 0) throw new Error('invalid_ron')
  return {
    hufPerEur,
    ronPerEur,
    source: 'api',
    date: typeof body?.date === 'string' ? body.date : '',
  }
}

function fallbackAuctionFxRates(): AuctionFxRates {
  return {
    hufPerEur: FALLBACK_HUF_PER_EUR,
    ronPerEur: FALLBACK_RON_PER_EUR,
    source: 'fallback',
    date: '',
  }
}

/** Szerver: közvetlen Frankfurter hívás (cron/API route). */
export async function loadAuctionFxRatesRemote(): Promise<AuctionFxRates> {
  if (cachedRemote && Date.now() - cacheRemoteTime < CACHE_MS) return cachedRemote
  try {
    const res = await fetch(AUCTION_FRANKFURTER_URL, { next: { revalidate: 300 } })
    if (!res.ok) throw new Error('rate_fetch_failed')
    cachedRemote = parseFrankfurterJson(await res.json())
    cacheRemoteTime = Date.now()
    return cachedRemote
  } catch {
    cachedRemote = fallbackAuctionFxRates()
    cacheRemoteTime = Date.now()
    return cachedRemote
  }
}

/** Kliens (és tesztek): same-origin API, majd cache. */
export async function fetchAuctionFxRates(): Promise<AuctionFxRates> {
  if (cachedClient && Date.now() - cacheClientTime < CACHE_MS) return cachedClient
  try {
    const res = await fetch('/api/fx/auction-display', { cache: 'no-store' })
    if (!res.ok) throw new Error('auction_fx_api_failed')
    const data = (await res.json()) as AuctionFxRates
    if (!Number.isFinite(data.hufPerEur) || data.hufPerEur <= 0) throw new Error('invalid_body')
    if (!Number.isFinite(data.ronPerEur) || data.ronPerEur <= 0) throw new Error('invalid_body')
    cachedClient = {
      hufPerEur: data.hufPerEur,
      ronPerEur: data.ronPerEur,
      source: data.source === 'api' ? 'api' : 'fallback',
      date: typeof data.date === 'string' ? data.date : '',
    }
    cacheClientTime = Date.now()
    return cachedClient
  } catch {
    cachedClient = fallbackAuctionFxRates()
    cacheClientTime = Date.now()
    return cachedClient
  }
}

/** Tájékoztató átváltás csak élő API árfolyamnál (fallback → eredeti összeg). */
export function auctionFxValidForConversion(fx: Pick<AuctionFxRates, 'source'>): boolean {
  return fx.source === 'api'
}