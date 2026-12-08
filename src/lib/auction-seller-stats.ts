/** Nem számít teszt, törölt / visszautalt, ki nem fizetett ügylet. */
export const COMPLETED_AUCTION_ORDER_WHERE = {
  isBetaTest: false,
  status: 'paid' as const,
  buyerConfirmedReceiptAt: { not: null as Date | null },
}

/** A nyilvános béta rendelései is látszanak, ha a vevő értékelt. */
export const PUBLIC_SELLER_RATING_ORDER_WHERE = {
  status: 'paid' as const,
}