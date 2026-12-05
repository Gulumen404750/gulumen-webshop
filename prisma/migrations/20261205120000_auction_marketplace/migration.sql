-- CreateTable
CREATE TABLE "ShopProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "size" TEXT,
    "label" TEXT,
    "sku" VARCHAR(50) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "purchaseCostHuf" INTEGER,
    "priceHuf" INTEGER,
    "priceEur" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopProductVariant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SellerProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sellerType" TEXT NOT NULL DEFAULT 'private',
    "displayName" TEXT NOT NULL,
    "businessName" TEXT,
    "taxId" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "suspended" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuctionListing" (
    "id" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "startPriceHuf" INTEGER NOT NULL,
    "currentPriceHuf" INTEGER NOT NULL DEFAULT 0,
    "bidIncrementHuf" INTEGER,
    "reservePriceHuf" INTEGER,
    "buyNowPriceHuf" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'HUF',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "shopProductId" TEXT,
    "shopSku" TEXT,
    "winningBidId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuctionListing_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuctionBid" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "bidderUserId" TEXT NOT NULL,
    "amountHuf" INTEGER NOT NULL,
    "isProxyDerived" BOOLEAN NOT NULL DEFAULT false,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuctionBid_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuctionAutoBid" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "maxAmountHuf" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuctionAutoBid_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuctionOrder" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "buyerUserId" TEXT NOT NULL,
    "finalPriceHuf" INTEGER NOT NULL,
    "sellerFeeHuf" INTEGER NOT NULL DEFAULT 0,
    "buyerFeeHuf" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'pending_payment',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuctionOrder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ShopProductVariant_sku_key" ON "ShopProductVariant"("sku");
CREATE INDEX "ShopProductVariant_productId_active_idx" ON "ShopProductVariant"("productId", "active");
CREATE UNIQUE INDEX "SellerProfile_userId_key" ON "SellerProfile"("userId");
CREATE INDEX "SellerProfile_sellerType_verified_idx" ON "SellerProfile"("sellerType", "verified");
CREATE INDEX "AuctionListing_status_endsAt_idx" ON "AuctionListing"("status", "endsAt");
CREATE INDEX "AuctionListing_shopSku_idx" ON "AuctionListing"("shopSku");
CREATE INDEX "AuctionListing_shopProductId_idx" ON "AuctionListing"("shopProductId");
CREATE UNIQUE INDEX "AuctionBid_idempotencyKey_key" ON "AuctionBid"("idempotencyKey");
CREATE INDEX "AuctionBid_listingId_createdAt_idx" ON "AuctionBid"("listingId", "createdAt");
CREATE INDEX "AuctionBid_bidderUserId_idx" ON "AuctionBid"("bidderUserId");
CREATE UNIQUE INDEX "AuctionAutoBid_listingId_userId_key" ON "AuctionAutoBid"("listingId", "userId");
CREATE UNIQUE INDEX "AuctionOrder_listingId_key" ON "AuctionOrder"("listingId");
CREATE INDEX "AuctionOrder_buyerUserId_status_idx" ON "AuctionOrder"("buyerUserId", "status");

ALTER TABLE "ShopProductVariant" ADD CONSTRAINT "ShopProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SellerProfile" ADD CONSTRAINT "SellerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionListing" ADD CONSTRAINT "AuctionListing_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionBid" ADD CONSTRAINT "AuctionBid_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "AuctionListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionBid" ADD CONSTRAINT "AuctionBid_bidderUserId_fkey" FOREIGN KEY ("bidderUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionAutoBid" ADD CONSTRAINT "AuctionAutoBid_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "AuctionListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionAutoBid" ADD CONSTRAINT "AuctionAutoBid_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionOrder" ADD CONSTRAINT "AuctionOrder_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "AuctionListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionOrder" ADD CONSTRAINT "AuctionOrder_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;