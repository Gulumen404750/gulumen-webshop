import { applyListingPercentBump } from '@/lib/auction-bid-currency'
import { computeBidIncrementHuf, minimumNextBidHuf } from '@/lib/auction-increment'

const QUICK_PICK_PERCENTS = [5, 10, 15, 20] as const

export type ProxyQuickPickInput = {
  startPriceHuf: number
  currentPriceHuf: number
  bidCount: number
  bidIncrementHuf: number | null
  listingCreatedAt?: Date | null
}

/** Automatikus max gyorsválasztók – nem licitálnak, csak kitöltik a mezőt. */
export function computeProxyQuickPickAmounts(input: ProxyQuickPickInput): number[] {
  const hasBids = input.bidCount > 0
  const base = hasBids ? input.currentPriceHuf : input.startPriceHuf
  const incrementOpts = {
    customIncrement: input.bidIncrementHuf,
    listingCreatedAt: input.listingCreatedAt ?? null,
  }
  const minBid = minimumNextBidHuf(
    input.currentPriceHuf,
    input.startPriceHuf,
    hasBids,
    incrementOpts
  )

  const seen = new Set<number>()
  const amounts: number[] = []

  for (const percent of QUICK_PICK_PERCENTS) {
    let amount = applyListingPercentBump(base, percent)
    if (hasBids) {
      const inc = computeBidIncrementHuf(input.currentPriceHuf, incrementOpts)
      if (amount <= input.currentPriceHuf) continue
      const steps = Math.max(1, Math.ceil((amount - input.currentPriceHuf) / inc))
      amount = input.currentPriceHuf + steps * inc
    }
    if (amount < minBid) continue
    if (amount <= base) continue
    if (seen.has(amount)) continue
    seen.add(amount)
    amounts.push(amount)
  }

  return amounts
}