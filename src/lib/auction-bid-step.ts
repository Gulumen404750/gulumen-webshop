/**
 * Kézi licit mező léptetése (nyilak, görgő): az aukció aktuális licitlépcsője szerint.
 * Nem licitál – csak a beírt összeget igazítja a minimum feletti lépcsőrácsra.
 */
export function stepAuctionBidAmount(
  amount: number,
  direction: 1 | -1,
  minimumNextBid: number,
  step: number
): number {
  const min = Math.floor(minimumNextBid)
  const inc = Math.max(1, Math.floor(step))
  let value = Math.floor(Number.isFinite(amount) ? amount : min)

  if (direction > 0) {
    if (value < min) return min
    const rel = value - min
    const onGrid = rel % inc === 0
    const next = onGrid ? value + inc : min + Math.ceil(rel / inc) * inc
    return next
  }

  if (value <= min) return min
  const rel = value - min
  const onGrid = rel % inc === 0
  const prev = onGrid ? value - inc : min + Math.floor(rel / inc) * inc
  return Math.max(min, prev)
}