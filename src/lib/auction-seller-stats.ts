/** Nem számít teszt, törölt / visszautalt, ki nem fizetett ügylet. */
export const COMPLETED_AUCTION_ORDER_WHERE = {
  isBetaTest: false,
  status: 'paid' as const,
  buyerConfirmedReceiptAt: { not: null as Date | null },
}

export const PUBLIC_SELLER_RATING_ORDER_WHERE = {
  isBetaTest: false,
  status: 'paid' as const,
}