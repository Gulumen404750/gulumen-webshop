import { computeBidIncrementHuf, minimumNextBidHuf } from '@/lib/auction-increment'

/** Utolsó perc: érvényes licit a meglévő lejárathoz pontosan 60 másodpercet ad. */
export const ANTI_SNIPING_WINDOW_MS = 60 * 1000
export const ANTI_SNIPING_EXTEND_MS = 60 * 1000

export type AuctionEngineListing = {
  id: string
  sellerUserId: string
  startPriceHuf: number
  currentPriceHuf: number
  bidIncrementHuf: number | null
  reservePriceHuf: number | null
  status: string
  endsAt: Date
  bidCount: number
  highBidderUserId: string | null
  listingCreatedAt?: Date | null
}

export type AuctionEngineAutoBid = { userId: string; maxAmountHuf: number }

export type PlaceBidInput = {
  listing: AuctionEngineListing
  bidderUserId: string
  bidAmountHuf: number
  autoBids: AuctionEngineAutoBid[]
  now?: Date
}

export type PlaceBidResult =
  | {
      ok: true
      listing: AuctionEngineListing
      placedBids: { userId: string; amountHuf: number; isProxyDerived: boolean }[]
      extendedEndsAt?: Date
    }
  | { ok: false; code: string }

export function applyAntiSniping(endsAt: Date, now: Date): Date | null {
  const remaining = endsAt.getTime() - now.getTime()
  if (remaining > 0 && remaining <= ANTI_SNIPING_WINDOW_MS) {
    return new Date(endsAt.getTime() + ANTI_SNIPING_EXTEND_MS)
  }
  return null
}

function cloneListing(l: AuctionEngineListing): AuctionEngineListing {
  return { ...l, endsAt: new Date(l.endsAt) }
}

/** Deterministic proxy resolution after a manual bid (unit-testable). */
export function placeBidOnListing(input: PlaceBidInput): PlaceBidResult {
  const now = input.now ?? new Date()
  let listing = cloneListing(input.listing)

  if (listing.status !== 'active') return { ok: false, code: 'auction_not_active' }
  if (listing.endsAt.getTime() <= now.getTime()) return { ok: false, code: 'auction_ended' }
  if (input.bidderUserId === listing.sellerUserId) return { ok: false, code: 'self_bid_forbidden' }

  const hasBids = listing.bidCount > 0
  const incrementOpts = {
    customIncrement: listing.bidIncrementHuf,
    listingCreatedAt: listing.listingCreatedAt ?? null,
  }
  const minBid = minimumNextBidHuf(
    listing.currentPriceHuf,
    listing.startPriceHuf,
    hasBids,
    incrementOpts
  )
  if (input.bidAmountHuf < minBid) return { ok: false, code: 'bid_too_low' }

  const placedBids: { userId: string; amountHuf: number; isProxyDerived: boolean }[] = []

  const inc = (price: number) => computeBidIncrementHuf(price, incrementOpts)

  /** Set new high bid; returns updated listing. */
  const setHigh = (userId: string, amount: number, proxy: boolean) => {
    listing.currentPriceHuf = Math.max(listing.currentPriceHuf, amount)
    listing.highBidderUserId = userId
    listing.bidCount += 1
    placedBids.push({ userId, amountHuf: amount, isProxyDerived: proxy })
  }

  const challenger = input.bidderUserId
  const challengerMax = input.bidAmountHuf

  const autos = [...input.autoBids].filter((a) => a.userId !== listing.sellerUserId)
  const incumbentId = listing.highBidderUserId
  const incumbentAuto = incumbentId ? autos.find((a) => a.userId === incumbentId) : undefined
  const challengerAuto = autos.find((a) => a.userId === challenger)

  const effectiveChallengerMax = Math.max(challengerMax, challengerAuto?.maxAmountHuf ?? 0)

  if (!incumbentId) {
    const startAmt = hasBids ? minBid : listing.startPriceHuf
    const firstAmt = Math.max(startAmt, Math.min(effectiveChallengerMax, challengerMax))
    setHigh(challenger, firstAmt, false)
  } else if (incumbentId === challenger) {
    return { ok: false, code: 'already_high_bidder' }
  } else {
    const incumbentMax = Math.max(incumbentAuto?.maxAmountHuf ?? 0, listing.currentPriceHuf)
  if (effectiveChallengerMax > incumbentMax) {
      const winAmount = Math.min(
        effectiveChallengerMax,
        incumbentMax + inc(incumbentMax)
      )
      setHigh(challenger, winAmount, winAmount > challengerMax)
    } else if (effectiveChallengerMax === incumbentMax) {
      // Tie: incumbent (earlier high bidder) keeps lead at same max.
      const keepAmount = Math.min(incumbentMax, effectiveChallengerMax)
      if (keepAmount > listing.currentPriceHuf) {
        setHigh(incumbentId, keepAmount, true)
      } else {
        return { ok: false, code: 'bid_too_low' }
      }
    } else {
      const counter = Math.min(incumbentMax, effectiveChallengerMax + inc(effectiveChallengerMax))
      setHigh(incumbentId, counter, true)
    }
  }

  // Second pass: another auto bidder may overtake
  const leader = listing.highBidderUserId!
  const rivals = autos.filter((a) => a.userId !== leader)
  for (const rival of rivals) {
    if (rival.maxAmountHuf <= listing.currentPriceHuf) continue
    const next = Math.min(rival.maxAmountHuf, listing.currentPriceHuf + inc(listing.currentPriceHuf))
    if (next > listing.currentPriceHuf) {
      setHigh(rival.userId, next, true)
    }
  }

  // Egy kézi licit és az általa kiváltott robotválasz együtt csak egyszer hosszabbít.
  let extendedEndsAt: Date | undefined
  const extended = applyAntiSniping(listing.endsAt, now)
  if (extended) {
    listing.endsAt = extended
    extendedEndsAt = extended
  }

  return { ok: true, listing, placedBids, extendedEndsAt }
}

export function closeListing(
  listing: AuctionEngineListing,
  now: Date = new Date()
): { status: 'ended' | 'sold'; winnerUserId: string | null; finalPriceHuf: number } {
  if (listing.endsAt.getTime() > now.getTime()) {
    throw new Error('auction_still_active')
  }
  const meetsReserve =
    listing.reservePriceHuf == null ||
    listing.currentPriceHuf >= listing.reservePriceHuf ||
    listing.bidCount === 0
  if (listing.bidCount === 0 || !listing.highBidderUserId || !meetsReserve) {
    return { status: 'ended', winnerUserId: null, finalPriceHuf: listing.currentPriceHuf }
  }
  return {
    status: 'sold',
    winnerUserId: listing.highBidderUserId,
    finalPriceHuf: listing.currentPriceHuf,
  }
}