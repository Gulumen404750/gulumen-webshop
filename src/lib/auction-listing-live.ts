import {
  formatBidIncrementLabelHuf,
  snapshotAuctionBidRules,
} from '@/lib/auction-increment'

export type AuctionListingLivePublic = {
  listingId: string
  version: number
  status: string
  startPriceHuf: number
  currentPriceHuf: number
  bidCount: number
  bidIncrementHuf: number | null
  listingCreatedAt: string
  currency: string
  endsAt: string
  minimumNextBidHuf: number
  bidIncrementStepHuf: number
  bidIncrementLabel: string
  incrementPolicy: 'fixed' | 'tier' | 'percent'
  displayPriceHuf: number
}

export type AuctionListingLiveViewer = {
  isLeading: boolean
  isOutbid: boolean
  autoBidMaxHuf: number | null
}

export type AuctionListingLivePayload = AuctionListingLivePublic & {
  viewer: AuctionListingLiveViewer | null
}

export function buildAuctionListingLivePublic(input: {
  listingId: string
  version: number
  status: string
  startPriceHuf: number
  currentPriceHuf: number
  bidCount: number
  bidIncrementHuf: number | null
  listingCreatedAt: Date
  currency: string
  endsAt: Date
}): AuctionListingLivePublic {
  const hasBids = input.bidCount > 0
  const rules = snapshotAuctionBidRules({
    startPriceHuf: input.startPriceHuf,
    currentPriceHuf: input.currentPriceHuf,
    hasBids,
    bidIncrementHuf: input.bidIncrementHuf,
    listingCreatedAt: input.listingCreatedAt,
  })
  const displayPriceHuf = hasBids ? input.currentPriceHuf : input.startPriceHuf
  return {
    listingId: input.listingId,
    version: input.version,
    status: input.status,
    startPriceHuf: input.startPriceHuf,
    currentPriceHuf: input.currentPriceHuf,
    bidCount: input.bidCount,
    bidIncrementHuf: input.bidIncrementHuf,
    listingCreatedAt: input.listingCreatedAt.toISOString(),
    currency: input.currency ?? 'HUF',
    endsAt: input.endsAt.toISOString(),
    minimumNextBidHuf: rules.minimumNextBidHuf,
    bidIncrementStepHuf: rules.bidIncrementHuf,
    bidIncrementLabel: formatBidIncrementLabelHuf(rules, input.bidIncrementHuf),
    incrementPolicy: rules.incrementPolicy,
    displayPriceHuf,
  }
}

export function buildAuctionListingLiveViewer(input: {
  viewerUserId: string
  highBidderUserId: string | null
  bidCount: number
  viewerHasBid: boolean
  viewerHasAutoBid: boolean
  viewerAutoBidMaxHuf: number | null
}): AuctionListingLiveViewer {
  const hasBids = input.bidCount > 0
  const isLeading = Boolean(
    input.highBidderUserId && input.highBidderUserId === input.viewerUserId
  )
  const participated = input.viewerHasBid || input.viewerHasAutoBid
  const isOutbid = Boolean(
    participated && hasBids && input.highBidderUserId && !isLeading
  )
  return {
    isLeading,
    isOutbid,
    autoBidMaxHuf: input.viewerAutoBidMaxHuf,
  }
}