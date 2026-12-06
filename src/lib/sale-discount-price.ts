/** Akciós ár számítása alapárból és kedvezmény %-ból (kliens + szerver). */
export function computeSaleDiscountPriceHuf(priceHuf: number, percentOff: number): number {
  return Math.max(0, Math.round(priceHuf * (1 - percentOff / 100)))
}