/** Hungarian marketplace default bid step table (HUF). */
export function computeBidIncrementHuf(currentPriceHuf: number, customIncrement?: number | null): number {
  if (customIncrement != null && customIncrement > 0) return customIncrement
  if (currentPriceHuf < 1_000) return 50
  if (currentPriceHuf < 5_000) return 100
  if (currentPriceHuf < 20_000) return 250
  if (currentPriceHuf < 100_000) return 500
  if (currentPriceHuf < 500_000) return 1_000
  return 2_500
}

export function minimumNextBidHuf(currentPriceHuf: number, startPriceHuf: number, hasBids: boolean, customIncrement?: number | null): number {
  if (!hasBids) return startPriceHuf
  return currentPriceHuf + computeBidIncrementHuf(currentPriceHuf, customIncrement)
}