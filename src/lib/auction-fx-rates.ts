/**
 * Aukció megjelenítési pénznem – közös Frankfurter forrás (ECB), mint a webshop EUR árfolyam.
 */
import { FALLBACK_HUF_PER_EUR } from '@/lib/euro-rate'

const FRANKFURTER_URL = 'https://api.frankfurter.app/latest?from=EUR&to=HUF,RON'

/** Hány RON = 1 EUR (Frankfurter). */
export const FALLBACK_RON_PER_EUR = 4.97

export type AuctionFxRates = {
  hufPerEur: number
  ronPerEur: number
  source: 'api' | 'fallback'
  date: string
}

let cached: AuctionFxRates | null = null
let cacheTime = 0
const CACHE_MS = 60 * 60 * 1000

export async function fetchAuctionFxRates(): Promise<AuctionFxRates> {
  if (cached && Date.now() - cacheTime < CACHE_MS) return cached
  try {
    const res = await fetch(FRANKFURTER_URL)
    if (!res.ok) throw new Error('rate_fetch_failed')
    const data = await res.json()
    const hufPerEur = Number(data?.rates?.HUF)
    const ronPerEur = Number(data?.rates?.RON)
    if (!Number.isFinite(hufPerEur) || hufPerEur <= 0) throw new Error('invalid_huf')
    if (!Number.isFinite(ronPerEur) || ronPerEur <= 0) throw new Error('invalid_ron')
    cached = {
      hufPerEur,
      ronPerEur,
      source: 'api',
      date: typeof data?.date === 'string' ? data.date : '',
    }
    cacheTime = Date.now()
    return cached
  } catch {
    cached = {
      hufPerEur: FALLBACK_HUF_PER_EUR,
      ronPerEur: FALLBACK_RON_PER_EUR,
      source: 'fallback',
      date: '',
    }
    cacheTime = Date.now()
    return cached
  }
}

/** Tájékoztató átváltás csak élő API árfolyamnál (fallback → eredeti összeg). */
export function auctionFxValidForConversion(fx: Pick<AuctionFxRates, 'source'>): boolean {
  return fx.source === 'api'
}