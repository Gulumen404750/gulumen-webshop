import { prisma, isDbConfigured } from '@/lib/prisma'
import { resolvePublicAuctionSellerName } from '@/lib/auction-card-seller'
import { placeBidOnListing, closeListing, type AuctionEngineListing } from '@/lib/auction-bidding-engine'
import { computeMarketplaceFees, getMarketplaceFeeConfig } from '@/lib/marketplace-fees'
import { registerInventoryChannelLock, type InventoryLockStore } from '@/lib/inventory-channel-lock'
import {
  assertDbInventoryChannelAvailable,
  registerDbInventoryChannelLock,
} from '@/lib/inventory-channel-lock-db'
import { notifyAuctionWonAndPayment } from '@/lib/auction-notification-jobs'
import { shouldNotifyPreviousLeaderOutbid } from '@/lib/auction-outbid-notify'
import { sendAuctionOutbidEmailAsync } from '@/lib/auction-email-send'
import { shouldMarkAuctionRecordsAsBetaTest } from '@/lib/auction-beta'
import {
  buildAuctionListingGallery,
  normalizeAuctionListingImagesForPersist,
} from '@/lib/auction-listing-images'
import {
  isAuctionSaleMode,
  isFixedPriceSaleMode,
  type AuctionSaleMode,
} from '@/lib/auction-listing-sale-mode'
import { planAutoBidSave } from '@/lib/auction-auto-bid-save'
import {
  buildAuctionListingLivePublic,
  buildAuctionListingLiveViewer,
  type AuctionListingLivePayload,
} from '@/lib/auction-listing-live'
import { getSession, resolveSessionUserId } from '@/lib/auth'

export type PublicAuctionListing = {
  id: string
  title: string
  description: string
  coverImage: string | null
  images: string[]
  currentPriceHuf: number
  startPriceHuf: number
  endsAt: Date
  status: string
  bidCount: number
  saleMode: AuctionSaleMode
  /** Nyilvános szállítási összegzés (megjegyzés + eladói ingyenes szállítás). */
  shippingOptions: unknown | null
}

const memoryLocks: InventoryLockStore = new Map()

function mapListing(row: {
  id: string
  title: string
  description: string
  coverImage?: string | null
  images?: string[]
  currentPriceHuf: number
  startPriceHuf: number
  endsAt: Date
  status: string
  saleMode?: string
  shippingOptions?: unknown
  _count?: { bids: number }
}): PublicAuctionListing {
  const gallery = buildAuctionListingGallery(row.coverImage, row.images)
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    coverImage: gallery[0] ?? null,
    images: gallery,
    currentPriceHuf: row.currentPriceHuf,
    startPriceHuf: row.startPriceHuf,
    endsAt: row.endsAt,
    status: row.status,
    bidCount: row._count?.bids ?? 0,
    saleMode: isFixedPriceSaleMode(row.saleMode) ? 'fixed_price' : 'auction',
    shippingOptions: row.shippingOptions ?? null,
  }
}

export async function getAuctionListingsPublic(params: {
  status?: string
  limit?: number
}): Promise<PublicAuctionListing[]> {
  if (!isDbConfigured()) return []
  const limit = Math.min(params.limit ?? 24, 100)
  const rows = await prisma.auctionListing.findMany({
    where: { status: params.status ?? 'active' },
    orderBy: { endsAt: 'asc' },
    take: limit,
    include: { _count: { select: { bids: true } } },
  })
  return rows.map(mapListing)
}

export async function getAuctionListingPublic(id: string): Promise<
  | (PublicAuctionListing & {
      currency: string
      sellerUserId: string
      sellerProfileId: string
      sellerDisplayName: string
      bidIncrementHuf: number | null
      reservePriceHuf: number | null
      listingCreatedAt: Date
      version: number
      sourceLocale: string
      originalTitle: string
      originalDescription: string
      bids: { amountHuf: number; createdAt: Date; bidderUserId: string }[]
    })
  | null
> {
  if (!isDbConfigured()) return null
  const row = await prisma.auctionListing.findUnique({
    where: { id },
    include: {
      seller: { select: { userId: true, id: true, displayName: true, user: { select: { name: true } } } },
      _count: { select: { bids: true } },
      bids: { orderBy: { createdAt: 'desc' }, take: 20 },
    },
  })
  if (!row) return null
  return {
    ...mapListing(row),
    currency: row.currency ?? 'HUF',
    sellerUserId: row.seller.userId,
    sellerProfileId: row.seller.id,
    sellerDisplayName:
      resolvePublicAuctionSellerName({
        greetingName: row.seller.user?.name,
        automaticName: row.seller.displayName,
      }) ?? 'Eladó',
    bidIncrementHuf: row.bidIncrementHuf,
    reservePriceHuf: row.reservePriceHuf,
    listingCreatedAt: row.createdAt,
    version: row.version,
    sourceLocale: row.sourceLocale ?? 'hu',
    originalTitle: row.title,
    originalDescription: row.description,
    bids: row.bids.map((b) => ({
      amountHuf: b.amountHuf,
      createdAt: b.createdAt,
      bidderUserId: b.bidderUserId,
    })),
  }
}

export async function ensureSellerProfile(userId: string, displayName: string) {
  return prisma.sellerProfile.upsert({
    where: { userId },
    create: { userId, displayName, sellerType: 'private' },
    update: {},
  })
}

export async function createAuctionListing(input: {
  userId: string
  displayName: string
  title: string
  description: string
  saleMode?: AuctionSaleMode
  startPriceHuf: number
  durationDays: number
  bidIncrementHuf?: number | null
  reservePriceHuf?: number | null
  buyNowPriceHuf?: number | null
  shopProductId?: string
  shopSku?: string
  brand?: string
  productModel?: string
  size?: string
  color?: string
  colors?: string[]
  material?: string
  materials?: string[]
  conditionLabel?: string
  category?: string
  subcategory?: string
  categoryNodeId?: string
  defects?: string
  coverImage?: string
  images?: string[]
  shippingOptions?: unknown
  listingKind?: string
}) {
  if ((input.listingKind ?? 'user') !== 'official') {
    input = { ...input, shopProductId: undefined, shopSku: undefined }
  }

  if (input.shopProductId || input.shopSku) {
    if (isDbConfigured()) {
      const product = input.shopProductId
        ? await prisma.product.findUnique({
            where: { id: input.shopProductId },
            select: { id: true, sku: true },
          })
        : input.shopSku
          ? await prisma.product.findFirst({
              where: { sku: input.shopSku },
              select: { id: true, sku: true },
            })
          : null
      if (!product) {
        throw new Error('shop_product_not_found')
      }
      if (input.shopSku && product.sku && product.sku !== input.shopSku) {
        throw new Error('shop_sku_mismatch')
      }
      input = {
        ...input,
        shopProductId: product.id,
        shopSku: product.sku ?? input.shopSku,
      }
    }
  }

  const seller = await ensureSellerProfile(input.userId, input.displayName)
  const saleMode: AuctionSaleMode = input.saleMode ?? 'auction'
  const days = Math.min(365, Math.max(1, input.durationDays))
  const endsAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000)

  const persistedImages = normalizeAuctionListingImagesForPersist({
    coverImage: input.coverImage,
    images: input.images,
  })

  const { detectAuctionListingSourceLocale } = await import('@/lib/auction-listing-locale-detect')
  const { auctionListingTextFingerprint } = await import('@/lib/auction-listing-translate')
  const sourceLocale = detectAuctionListingSourceLocale(input.title, input.description)
  const translationFingerprint = auctionListingTextFingerprint(input.title, input.description)

  const listingData = {
    sellerProfileId: seller.id,
    title: input.title,
    description: input.description,
    sourceLocale,
    translationFingerprint,
    saleMode,
    startPriceHuf: input.startPriceHuf,
    currentPriceHuf: saleMode === 'fixed_price' ? input.startPriceHuf : 0,
    bidIncrementHuf: saleMode === 'auction' ? (input.bidIncrementHuf ?? null) : null,
    reservePriceHuf: null,
    buyNowPriceHuf: null,
    status: 'active' as const,
    endsAt,
    shopProductId: input.shopProductId ?? null,
    shopSku: input.shopSku ?? null,
    brand: input.brand ?? null,
    productModel: input.productModel ?? null,
    size: input.size ?? null,
    color: input.color ?? null,
    colors: input.colors ?? [],
    material: input.material ?? null,
    materials: input.materials ?? [],
    conditionLabel: input.conditionLabel ?? null,
    category: input.category ?? null,
    subcategory: input.subcategory ?? null,
    categoryNodeId: input.categoryNodeId ?? null,
    defects: input.defects ?? null,
    coverImage: persistedImages.coverImage,
    images: persistedImages.images,
    shippingOptions: input.shippingOptions ?? undefined,
    listingKind: input.listingKind ?? 'user',
    isBetaTest: shouldMarkAuctionRecordsAsBetaTest(),
  }

  if (!isDbConfigured()) {
    if (input.shopSku || input.shopProductId) {
      registerInventoryChannelLock(memoryLocks, {
        sku: input.shopSku,
        productId: input.shopProductId,
        channel: 'auction',
        referenceId: `new:${seller.id}`,
      })
    }
    return prisma.auctionListing.create({ data: listingData })
  }

  return prisma.$transaction(async (tx) => {
    if (input.shopSku || input.shopProductId) {
      await assertDbInventoryChannelAvailable(tx, {
        sku: input.shopSku,
        productId: input.shopProductId,
        channel: 'auction',
        referenceId: 'pending',
      })
    }
    const listing = await tx.auctionListing.create({ data: listingData })
    if (input.shopSku || input.shopProductId) {
      await registerDbInventoryChannelLock(tx, {
        sku: input.shopSku,
        productId: input.shopProductId,
        channel: 'auction',
        referenceId: listing.id,
      })
    }
    return listing
  })
}

export async function placeAuctionBid(input: {
  listingId: string
  bidderUserId: string
  amountHuf: number
  idempotencyKey?: string
}) {
  if (input.idempotencyKey) {
    const existing = await prisma.auctionBid.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    })
    if (existing) return { ok: true as const, bidId: existing.id, duplicate: true }
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "AuctionListing" WHERE id = ${input.listingId} FOR UPDATE`
    const listing = await tx.auctionListing.findUnique({
      where: { id: input.listingId },
      include: {
        seller: true,
        autoBids: true,
        bids: { orderBy: { amountHuf: 'desc' }, take: 1 },
        _count: { select: { bids: true } },
      },
    })
    if (!listing) return { ok: false as const, code: 'not_found' }
    if (!isAuctionSaleMode(listing.saleMode)) {
      return { ok: false as const, code: 'sale_mode_not_auction' }
    }

    const previousHighBidderId = listing.bids[0]?.bidderUserId ?? null

    const engine: AuctionEngineListing = {
      id: listing.id,
      sellerUserId: listing.seller.userId,
      startPriceHuf: listing.startPriceHuf,
      currentPriceHuf: listing.currentPriceHuf,
      bidIncrementHuf: listing.bidIncrementHuf,
      reservePriceHuf: listing.reservePriceHuf,
      status: listing.status,
      endsAt: listing.endsAt,
      bidCount: listing._count.bids,
      highBidderUserId: previousHighBidderId,
      listingCreatedAt: listing.createdAt,
    }

    const result = placeBidOnListing({
      listing: engine,
      bidderUserId: input.bidderUserId,
      bidAmountHuf: input.amountHuf,
      autoBids: listing.autoBids.map((a) => ({ userId: a.userId, maxAmountHuf: a.maxAmountHuf })),
    })
    if (!result.ok) return result

    if (result.listing.currentPriceHuf < listing.currentPriceHuf) {
      return { ok: false as const, code: 'bid_too_low' }
    }

    const updatedListing = await tx.auctionListing.updateMany({
      where: { id: listing.id, status: 'active', version: listing.version },
      data: {
        currentPriceHuf: result.listing.currentPriceHuf,
        endsAt: result.extendedEndsAt ?? result.listing.endsAt,
        version: { increment: 1 },
      },
    })
    if (updatedListing.count === 0) {
      return { ok: false as const, code: 'auction_not_active' }
    }

    const bidBeta = listing.isBetaTest || shouldMarkAuctionRecordsAsBetaTest()
    for (const pb of result.placedBids) {
      await tx.auctionBid.create({
        data: {
          listingId: listing.id,
          bidderUserId: pb.userId,
          amountHuf: pb.amountHuf,
          isProxyDerived: pb.isProxyDerived,
          isBetaTest: bidBeta,
          idempotencyKey:
            pb === result.placedBids[result.placedBids.length - 1]
              ? input.idempotencyKey
              : undefined,
        },
      })
    }

    const lastBid = await tx.auctionBid.findFirst({
      where: { listingId: listing.id },
      orderBy: { createdAt: 'desc' },
    })

    const newHighUserId = result.listing.highBidderUserId
    const listingHref = `/auction/${listing.id}`

    let outbidRecipientId: string | null = null
    if (
      shouldNotifyPreviousLeaderOutbid({
        previousHighBidderId,
        newHighBidderId: newHighUserId,
        triggeringBidderUserId: input.bidderUserId,
      })
    ) {
      outbidRecipientId = previousHighBidderId
      await tx.auctionNotification.create({
        data: {
          userId: previousHighBidderId!,
          kind: 'outbid',
          title: 'Túllicitáltak',
          body: `„${listing.title}” – új leading licit: ${result.listing.currentPriceHuf.toLocaleString('hu-HU')} Ft`,
          href: listingHref,
          listingId: listing.id,
        },
      })
    }

    if (listing.seller.userId !== input.bidderUserId) {
      await tx.auctionNotification.create({
        data: {
          userId: listing.seller.userId,
          kind: 'seller_new_bid',
          title: 'Új licit a termékedre',
          body: `„${listing.title}” – ${result.listing.currentPriceHuf.toLocaleString('hu-HU')} Ft`,
          href: listingHref,
          listingId: listing.id,
        },
      })
    }

    return {
      ok: true as const,
      bidId: lastBid?.id ?? '',
      duplicate: false,
      outbidEmail:
        outbidRecipientId && lastBid?.id
          ? {
              userId: outbidRecipientId,
              listingId: listing.id,
              listingTitle: listing.title,
              winningBidId: lastBid.id,
            }
          : undefined,
    }
  }).then((result) => {
    if (result.ok && !result.duplicate && result.outbidEmail) {
      void sendAuctionOutbidEmailAsync(result.outbidEmail)
    }
    return result
  })
}

export async function getAuctionListingLive(
  listingId: string,
  request?: Request
): Promise<AuctionListingLivePayload | null> {
  if (!isDbConfigured()) return null
  const row = await prisma.auctionListing.findUnique({
    where: { id: listingId },
    include: {
      seller: { select: { userId: true } },
      bids: { orderBy: { amountHuf: 'desc' }, take: 1 },
      _count: { select: { bids: true } },
    },
  })
  if (!row) return null

  const publicPart = buildAuctionListingLivePublic({
    listingId: row.id,
    version: row.version,
    status: row.status,
    startPriceHuf: row.startPriceHuf,
    currentPriceHuf: row.currentPriceHuf,
    bidCount: row._count.bids,
    bidIncrementHuf: row.bidIncrementHuf,
    listingCreatedAt: row.createdAt,
    currency: row.currency ?? 'HUF',
    endsAt: row.endsAt,
  })

  let viewer: AuctionListingLivePayload['viewer'] = null
  if (request) {
    const session = await getSession(request)
    const viewerUserId = session ? await resolveSessionUserId(session) : null
    if (viewerUserId && viewerUserId !== row.seller.userId) {
      const highBidderUserId = row.bids[0]?.bidderUserId ?? null
      const [viewerBid, viewerAuto] = await Promise.all([
        prisma.auctionBid.findFirst({
          where: { listingId: row.id, bidderUserId: viewerUserId },
          select: { id: true },
        }),
        prisma.auctionAutoBid.findUnique({
          where: { listingId_userId: { listingId: row.id, userId: viewerUserId } },
          select: { maxAmountHuf: true },
        }),
      ])
      viewer = buildAuctionListingLiveViewer({
        viewerUserId,
        highBidderUserId,
        bidCount: row._count.bids,
        viewerHasBid: Boolean(viewerBid),
        viewerHasAutoBid: Boolean(viewerAuto),
        viewerAutoBidMaxHuf: viewerAuto?.maxAmountHuf ?? null,
      })
    }
  }

  return { ...publicPart, viewer }
}

export async function getViewerAutoBidMax(
  listingId: string,
  userId: string
): Promise<number | null> {
  if (!isDbConfigured()) return null
  const row = await prisma.auctionAutoBid.findUnique({
    where: { listingId_userId: { listingId, userId } },
    select: { maxAmountHuf: true },
  })
  return row?.maxAmountHuf ?? null
}

export async function setAuctionAutoBid(input: {
  listingId: string
  userId: string
  maxAmountHuf: number
}) {
  const listing = await prisma.auctionListing.findUnique({
    where: { id: input.listingId },
    include: {
      seller: true,
      bids: { orderBy: { amountHuf: 'desc' }, take: 1 },
      _count: { select: { bids: true } },
    },
  })
  if (!listing) return { ok: false as const, code: 'not_found' }
  if (!isAuctionSaleMode(listing.saleMode)) {
    return { ok: false as const, code: 'sale_mode_not_auction' }
  }
  if (listing.status !== 'active') {
    return { ok: false as const, code: 'auction_not_active' }
  }
  if (input.userId === listing.seller.userId) {
    return { ok: false as const, code: 'self_bid_forbidden' }
  }

  const maxAmountHuf = Math.floor(input.maxAmountHuf)
  const hasBids = listing._count.bids > 0
  const highBidderId = listing.bids[0]?.bidderUserId ?? null
  const isHighBidder = highBidderId === input.userId
  const incrementOpts = {
    customIncrement: listing.bidIncrementHuf,
    listingCreatedAt: listing.createdAt,
  }

  const plan = planAutoBidSave({
    maxAmountHuf,
    isHighBidder,
    currentPriceHuf: listing.currentPriceHuf,
    startPriceHuf: listing.startPriceHuf,
    hasBids,
    incrementOpts,
  })
  if (!plan.ok) return plan

  await prisma.auctionAutoBid.upsert({
    where: { listingId_userId: { listingId: input.listingId, userId: input.userId } },
    create: {
      listingId: input.listingId,
      userId: input.userId,
      maxAmountHuf,
    },
    update: { maxAmountHuf },
  })

  if (plan.mode === 'proxy_only') {
    return {
      ok: true as const,
      proxyOnly: true as const,
      maxAmountHuf,
      currentPriceHuf: listing.currentPriceHuf,
      message: plan.message,
    }
  }

  const bidResult = await placeAuctionBid({
    listingId: input.listingId,
    bidderUserId: input.userId,
    amountHuf: plan.openingBidHuf,
  })
  if (!bidResult.ok) return bidResult

  return {
    ok: true as const,
    proxyOnly: false as const,
    maxAmountHuf,
    bidId: bidResult.bidId,
    duplicate: bidResult.duplicate,
    message: `Automatikus licit aktív, maximum: ${maxAmountHuf.toLocaleString('hu-HU')} Ft.`,
  }
}

export async function getMyAuctionBids(userId: string) {
  if (!isDbConfigured()) return []
  return prisma.auctionBid.findMany({
    where: { bidderUserId: userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      listing: { select: { id: true, title: true, status: true, currentPriceHuf: true, endsAt: true } },
    },
  })
}

export async function getMyAuctionListings(userId: string) {
  if (!isDbConfigured()) return []
  const profile = await prisma.sellerProfile.findUnique({ where: { userId } })
  if (!profile) return []
  return prisma.auctionListing.findMany({
    where: { sellerProfileId: profile.id },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { bids: true } } },
  })
}

export async function getMyAuctionOrders(userId: string) {
  if (!isDbConfigured()) return []
  return prisma.auctionOrder.findMany({
    where: { buyerUserId: userId },
    orderBy: { createdAt: 'desc' },
    include: {
      listing: {
        select: {
          title: true,
          id: true,
          sellerProfileId: true,
          seller: { select: { userId: true } },
        },
      },
      sellerRating: { select: { id: true } },
    },
  })
}

export async function createMarketplaceDispute(input: {
  reporterUserId: string
  subject: string
  body: string
  listingId?: string
  auctionOrderId?: string
}) {
  if (input.auctionOrderId) {
    const order = await prisma.auctionOrder.findUnique({
      where: { id: input.auctionOrderId },
      select: {
        id: true,
        buyerUserId: true,
        listingId: true,
        listing: { select: { seller: { select: { userId: true } } } },
      },
    })
    if (!order) throw new Error('order_not_found')
    const sellerUserId = order.listing.seller.userId
    if (order.buyerUserId !== input.reporterUserId && sellerUserId !== input.reporterUserId) {
      throw new Error('forbidden')
    }
    if (input.listingId && input.listingId !== order.listingId) {
      throw new Error('listing_mismatch')
    }
    input = { ...input, listingId: order.listingId }
  } else if (input.listingId) {
    const listing = await prisma.auctionListing.findUnique({
      where: { id: input.listingId },
      select: {
        id: true,
        seller: { select: { userId: true } },
        order: { select: { buyerUserId: true } },
      },
    })
    if (!listing) throw new Error('listing_not_found')
    const allowed =
      listing.seller.userId === input.reporterUserId ||
      listing.order?.buyerUserId === input.reporterUserId
    if (!allowed) throw new Error('forbidden')
  } else {
    throw new Error('order_or_listing_required')
  }
  return prisma.marketplaceDispute.create({ data: input })
}

export async function createSellerRating(input: {
  reviewerUserId: string
  auctionOrderId: string
  stars: number
  comment?: string
}) {
  const { evaluateAuctionRatingEligibility, getAuctionOrderForBuyer } = await import(
    '@/lib/auction-rating-eligibility'
  )
  const order = await getAuctionOrderForBuyer(input.auctionOrderId, input.reviewerUserId)
  if (!order) throw new Error('order_not_found')
  const gate = evaluateAuctionRatingEligibility(order, input.reviewerUserId)
  if (!gate.ok) throw new Error(gate.code)
  if (input.stars < 1 || input.stars > 5) throw new Error('invalid_stars')
  return prisma.sellerRating.create({
    data: {
      auctionOrderId: order.id,
      sellerProfileId: order.listing.sellerProfileId,
      listingId: order.listing.id,
      reviewerUserId: input.reviewerUserId,
      stars: input.stars,
      comment: input.comment,
    },
  })
}

export async function purchaseFixedPriceListing(input: {
  listingId: string
  buyerUserId: string
  idempotencyKey?: string
}) {
  if (!isDbConfigured()) return { ok: false as const, code: 'db_not_configured' }

  return prisma.$transaction(async (tx) => {
    const listing = await tx.auctionListing.findUnique({
      where: { id: input.listingId },
      include: { seller: true, order: true },
    })
    if (!listing || listing.status !== 'active') {
      return { ok: false as const, code: 'not_available' }
    }
    if (!isFixedPriceSaleMode(listing.saleMode)) {
      return { ok: false as const, code: 'sale_mode_not_fixed' }
    }
    if (listing.seller.userId === input.buyerUserId) {
      return { ok: false as const, code: 'self_purchase_forbidden' }
    }
    if (listing.order) {
      return { ok: false as const, code: 'already_sold' }
    }

    const feeConfig = await getMarketplaceFeeConfig()
    const fees = computeMarketplaceFees(listing.startPriceHuf, feeConfig)

    await tx.auctionListing.update({
      where: { id: listing.id },
      data: { status: 'sold', currentPriceHuf: listing.startPriceHuf },
    })

    const order = await tx.auctionOrder.create({
      data: {
        listingId: listing.id,
        buyerUserId: input.buyerUserId,
        finalPriceHuf: listing.startPriceHuf,
        sellerFeeHuf: fees.sellerFeeHuf,
        buyerFeeHuf: fees.buyerFeeHuf,
        status: 'pending_payment',
        isBetaTest: listing.isBetaTest || shouldMarkAuctionRecordsAsBetaTest(),
      },
    })

    await notifyAuctionWonAndPayment({
      listingId: listing.id,
      listingTitle: listing.title,
      winnerUserId: input.buyerUserId,
      sellerUserId: listing.seller.userId,
      finalPriceHuf: listing.startPriceHuf,
    })

    return { ok: true as const, orderId: order.id, finalPriceHuf: listing.startPriceHuf }
  })
}

export async function closeExpiredAuctions(now = new Date()) {
  if (!isDbConfigured()) return { closed: 0 }
  const expired = await prisma.auctionListing.findMany({
    where: { status: 'active', saleMode: 'auction', endsAt: { lte: now } },
    include: {
      bids: { orderBy: { amountHuf: 'desc' }, take: 1 },
      seller: { select: { userId: true } },
    },
  })
  const feeConfig = await getMarketplaceFeeConfig()
  let closed = 0
  for (const row of expired) {
    const closedOne = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "AuctionListing" WHERE id = ${row.id} FOR UPDATE`
      const fresh = await tx.auctionListing.findUnique({
        where: { id: row.id },
        include: {
          bids: { orderBy: { amountHuf: 'desc' }, take: 1 },
          seller: { select: { userId: true } },
        },
      })
      if (!fresh || fresh.status !== 'active' || fresh.endsAt.getTime() > now.getTime()) {
        return false
      }
      const engine: AuctionEngineListing = {
        id: fresh.id,
        sellerUserId: '',
        startPriceHuf: fresh.startPriceHuf,
        currentPriceHuf: fresh.currentPriceHuf,
        bidIncrementHuf: fresh.bidIncrementHuf,
        reservePriceHuf: fresh.reservePriceHuf,
        status: fresh.status,
        endsAt: fresh.endsAt,
        bidCount: fresh.bids.length,
        highBidderUserId: fresh.bids[0]?.bidderUserId ?? null,
      }
      const outcome = closeListing(engine, now)
      if (outcome.status === 'sold' && outcome.winnerUserId) {
        const fees = computeMarketplaceFees(outcome.finalPriceHuf, feeConfig)
        const claimed = await tx.auctionListing.updateMany({
          where: { id: fresh.id, status: 'active' },
          data: { status: 'sold' },
        })
        if (claimed.count === 0) return false
        await tx.auctionOrder.create({
          data: {
            listingId: fresh.id,
            buyerUserId: outcome.winnerUserId,
            finalPriceHuf: outcome.finalPriceHuf,
            sellerFeeHuf: fees.sellerFeeHuf,
            buyerFeeHuf: fees.buyerFeeHuf,
            status: 'pending_payment',
            isBetaTest: fresh.isBetaTest || shouldMarkAuctionRecordsAsBetaTest(),
          },
        })
        if (fresh.shopSku || fresh.shopProductId) {
          const { releaseDbInventoryChannelLock } = await import('@/lib/inventory-channel-lock-db')
          await releaseDbInventoryChannelLock(tx, {
            sku: fresh.shopSku,
            productId: fresh.shopProductId,
            channel: 'auction',
            referenceId: fresh.id,
          })
        }
        return {
          sold: true as const,
          listingId: fresh.id,
          listingTitle: fresh.title,
          winnerUserId: outcome.winnerUserId,
          sellerUserId: fresh.seller.userId,
          finalPriceHuf: outcome.finalPriceHuf,
        }
      }
      const claimed = await tx.auctionListing.updateMany({
        where: { id: fresh.id, status: 'active' },
        data: { status: 'ended' },
      })
      if (claimed.count === 0) return false
      if (fresh.shopSku || fresh.shopProductId) {
        const { releaseDbInventoryChannelLock } = await import('@/lib/inventory-channel-lock-db')
        await releaseDbInventoryChannelLock(tx, {
          sku: fresh.shopSku,
          productId: fresh.shopProductId,
          channel: 'auction',
          referenceId: fresh.id,
        })
      }
      return { sold: false as const }
    })
    if (!closedOne) continue
    if (typeof closedOne === 'object' && closedOne.sold) {
      await notifyAuctionWonAndPayment({
        listingId: closedOne.listingId,
        listingTitle: closedOne.listingTitle,
        winnerUserId: closedOne.winnerUserId,
        sellerUserId: closedOne.sellerUserId,
        finalPriceHuf: closedOne.finalPriceHuf,
      })
    }
    closed += 1
  }
  return { closed }
}