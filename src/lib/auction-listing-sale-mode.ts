export const AUCTION_SALE_MODES = ['auction', 'fixed_price'] as const
export type AuctionSaleMode = (typeof AUCTION_SALE_MODES)[number]

export function parseAuctionSaleMode(raw: unknown): AuctionSaleMode | null {
  if (raw === 'auction' || raw === 'fixed_price') return raw
  return null
}

/** Új hirdetés payload – másik mód mezőit elutasítja. */
export function normalizeAuctionListingCreatePricing(input: {
  saleMode?: unknown
  startPriceHuf?: unknown
  fixedPriceHuf?: unknown
  durationDays?: unknown
  bidIncrementHuf?: unknown
  reservePriceHuf?: unknown
  buyNowPriceHuf?: unknown
}):
  | {
      ok: true
      saleMode: AuctionSaleMode
      startPriceHuf: number
      durationDays: number
      bidIncrementHuf: number | null
      reservePriceHuf: null
      buyNowPriceHuf: null
    }
  | { ok: false; error: string } {
  const saleMode = parseAuctionSaleMode(input.saleMode) ?? 'auction'

  if (saleMode === 'fixed_price') {
    if (input.bidIncrementHuf != null && Number(input.bidIncrementHuf) > 0) {
      return { ok: false, error: 'bid_fields_not_allowed' }
    }
    if (input.reservePriceHuf != null && Number(input.reservePriceHuf) > 0) {
      return { ok: false, error: 'reserve_not_allowed' }
    }
    if (input.buyNowPriceHuf != null && Number(input.buyNowPriceHuf) > 0) {
      return { ok: false, error: 'buy_now_not_allowed' }
    }
    const price = Number(
      input.fixedPriceHuf != null && input.fixedPriceHuf !== ''
        ? input.fixedPriceHuf
        : input.startPriceHuf
    )
    if (!Number.isFinite(price) || price < 1) return { ok: false, error: 'validation' }
    return {
      ok: true,
      saleMode: 'fixed_price',
      startPriceHuf: Math.floor(price),
      durationDays: 365,
      bidIncrementHuf: null,
      reservePriceHuf: null,
      buyNowPriceHuf: null,
    }
  }

  if (input.buyNowPriceHuf != null && Number(input.buyNowPriceHuf) > 0) {
    return { ok: false, error: 'buy_now_not_allowed' }
  }
  if (input.reservePriceHuf != null && Number(input.reservePriceHuf) > 0) {
    return { ok: false, error: 'reserve_not_allowed' }
  }
  if (input.fixedPriceHuf != null && Number(input.fixedPriceHuf) > 0) {
    return { ok: false, error: 'fixed_price_field_not_allowed' }
  }

  const startPriceHuf = Number(input.startPriceHuf)
  const durationDays = Number(input.durationDays ?? 7)
  if (!Number.isFinite(startPriceHuf) || startPriceHuf < 1) {
    return { ok: false, error: 'validation' }
  }
  const bidIncrementHuf =
    input.bidIncrementHuf != null && input.bidIncrementHuf !== ''
      ? Number(input.bidIncrementHuf)
      : null
  if (bidIncrementHuf != null && (!Number.isFinite(bidIncrementHuf) || bidIncrementHuf < 1)) {
    return { ok: false, error: 'validation' }
  }

  return {
    ok: true,
    saleMode: 'auction',
    startPriceHuf: Math.floor(startPriceHuf),
    durationDays: Math.min(30, Math.max(1, Math.floor(durationDays))),
    bidIncrementHuf: bidIncrementHuf != null ? Math.floor(bidIncrementHuf) : null,
    reservePriceHuf: null,
    buyNowPriceHuf: null,
  }
}

export function isAuctionSaleMode(mode: string | null | undefined): mode is 'auction' {
  return mode === 'auction' || mode == null || mode === ''
}

export function isFixedPriceSaleMode(mode: string | null | undefined): mode is 'fixed_price' {
  return mode === 'fixed_price'
}