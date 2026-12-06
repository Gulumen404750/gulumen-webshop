/**
 * Közös szerver- és kliensoldali licitlépcső / minimum szabályok.
 * Fix lépcső: a hirdetésen tárolt `bidIncrementHuf`.
 * Null lépcső, régi hirdetés: tier táblázat (visszamenőlegesen változatlan).
 * Null lépcső, új hirdetés (deploy után): max(250 Ft, aktuális ár 5%, felfelé kerekítve).
 */

export type BidIncrementOptions = {
  customIncrement?: number | null
  listingCreatedAt?: Date | null
}

/** Új, automatikus lépcsőjű aukciók ettől a naptól (UTC). */
export const AUTO_PERCENT_INCREMENT_FROM_MS = Date.UTC(2026, 11, 6, 23, 0, 0)

export function incrementPolicy(opts: BidIncrementOptions): 'fixed' | 'tier' | 'percent' {
  if (opts.customIncrement != null && opts.customIncrement > 0) return 'fixed'
  const created = opts.listingCreatedAt?.getTime()
  if (created != null && created >= AUTO_PERCENT_INCREMENT_FROM_MS) return 'percent'
  return 'tier'
}

function normalizeIncrementOptions(
  opts?: BidIncrementOptions | number | null
): BidIncrementOptions {
  if (opts == null || typeof opts === 'number') {
    return { customIncrement: opts ?? null }
  }
  return opts
}

/** Hungarian marketplace legacy tier table (HUF) – null lépcső, régi hirdetések. */
function legacyTierIncrementHuf(currentPriceHuf: number): number {
  if (currentPriceHuf < 1_000) return 50
  if (currentPriceHuf < 5_000) return 100
  if (currentPriceHuf < 20_000) return 250
  if (currentPriceHuf < 100_000) return 500
  if (currentPriceHuf < 500_000) return 1_000
  return 2_500
}

export function computeBidIncrementHuf(
  currentPriceHuf: number,
  opts?: BidIncrementOptions | number | null
): number {
  const options = normalizeIncrementOptions(opts)
  if (options.customIncrement != null && options.customIncrement > 0) {
    return Math.floor(options.customIncrement)
  }
  const policy = incrementPolicy(options)
  if (policy === 'percent') {
    return Math.max(250, Math.ceil(currentPriceHuf * 0.05))
  }
  return legacyTierIncrementHuf(currentPriceHuf)
}

export function minimumNextBidHuf(
  currentPriceHuf: number,
  startPriceHuf: number,
  hasBids: boolean,
  opts?: BidIncrementOptions | number | null
): number {
  if (!hasBids) return startPriceHuf
  return currentPriceHuf + computeBidIncrementHuf(currentPriceHuf, opts)
}

export type AuctionBidRuleSnapshot = {
  bidIncrementHuf: number
  minimumNextBidHuf: number
  incrementPolicy: 'fixed' | 'tier' | 'percent'
}

export function snapshotAuctionBidRules(input: {
  startPriceHuf: number
  currentPriceHuf: number
  hasBids: boolean
  bidIncrementHuf: number | null
  listingCreatedAt?: Date | null
}): AuctionBidRuleSnapshot {
  const opts: BidIncrementOptions = {
    customIncrement: input.bidIncrementHuf,
    listingCreatedAt: input.listingCreatedAt ?? null,
  }
  const priceForStep = input.hasBids ? input.currentPriceHuf : input.startPriceHuf
  return {
    bidIncrementHuf: computeBidIncrementHuf(priceForStep, opts),
    minimumNextBidHuf: minimumNextBidHuf(
      input.currentPriceHuf,
      input.startPriceHuf,
      input.hasBids,
      opts
    ),
    incrementPolicy: incrementPolicy(opts),
  }
}

export function formatBidIncrementLabelHuf(
  snapshot: Pick<AuctionBidRuleSnapshot, 'bidIncrementHuf' | 'incrementPolicy'>,
  storedCustom: number | null
): string {
  if (storedCustom != null && storedCustom > 0) {
    return `${storedCustom.toLocaleString('hu-HU')} Ft`
  }
  if (snapshot.incrementPolicy === 'percent') {
    return `${snapshot.bidIncrementHuf.toLocaleString('hu-HU')} Ft (5%, min. 250 Ft)`
  }
  return `${snapshot.bidIncrementHuf.toLocaleString('hu-HU')} Ft`
}