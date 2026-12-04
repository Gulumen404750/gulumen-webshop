import type { TreasuryRateLog } from '@/lib/crypto-treasury/types'
import { dec } from '@/lib/crypto-treasury/decimal'

export function latestRate(
  logs: TreasuryRateLog[],
  asset: string,
  fiatCurrency = 'HUF'
): { price: string; ts: string; source: string } | null {
  const match = logs
    .filter((r) => r.asset === asset && r.fiatCurrency === fiatCurrency)
    .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0]
  if (!match) return null
  return { price: match.rate, ts: match.capturedAt, source: match.source }
}

export function ratesInWindow(
  logs: TreasuryRateLog[],
  asset: string,
  fiatCurrency: string,
  since: Date,
  until: Date
): TreasuryRateLog[] {
  const sinceIso = since.toISOString()
  const untilIso = until.toISOString()
  return logs.filter(
    (r) =>
      r.asset === asset &&
      r.fiatCurrency === fiatCurrency &&
      r.capturedAt >= sinceIso &&
      r.capturedAt < untilIso
  )
}

export function swingPercentMinMax(prices: string[]): { swingPct: string; min: string; max: string } | null {
  if (prices.length < 2) return null
  const nums = prices.map((p) => dec(p))
  let lo = nums[0]
  let hi = nums[0]
  for (const n of nums) {
    if (n.lt(lo)) lo = n
    if (n.gt(hi)) hi = n
  }
  if (lo.lte(0)) return null
  const swing = hi.minus(lo).div(lo).mul(100).toDecimalPlaces(2)
  return { swingPct: swing.toFixed(), min: lo.toFixed(), max: hi.toFixed() }
}