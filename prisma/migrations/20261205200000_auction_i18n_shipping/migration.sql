CREATE TABLE "AuctionListingTranslation" (
    "id" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sourceLocale" TEXT NOT NULL,
    "provider" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuctionListingTranslation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuctionShipmentBundle" (
    "id" TEXT NOT NULL,
    "buyerUserId" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "shippingPostalCode" TEXT,
    "shippingCity" TEXT,
    "shippingStreet" TEXT,
    "shippingHouseNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuctionShipmentBundle_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuctionShipmentBundleItem" (
    "id" TEXT NOT NULL,
    "bundleId" TEXT NOT NULL,
    "auctionOrderId" TEXT NOT NULL,

    CONSTRAINT "AuctionShipmentBundleItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AuctionListingTranslation_listingId_locale_key" ON "AuctionListingTranslation"("listingId", "locale");
CREATE INDEX "AuctionListingTranslation_locale_idx" ON "AuctionListingTranslation"("locale");
CREATE INDEX "AuctionShipmentBundle_buyerUserId_status_idx" ON "AuctionShipmentBundle"("buyerUserId", "status");
CREATE INDEX "AuctionShipmentBundle_sellerProfileId_idx" ON "AuctionShipmentBundle"("sellerProfileId");
CREATE UNIQUE INDEX "AuctionShipmentBundleItem_auctionOrderId_key" ON "AuctionShipmentBundleItem"("auctionOrderId");
CREATE INDEX "AuctionShipmentBundleItem_bundleId_idx" ON "AuctionShipmentBundleItem"("bundleId");

ALTER TABLE "AuctionListingTranslation" ADD CONSTRAINT "AuctionListingTranslation_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "AuctionListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionShipmentBundle" ADD CONSTRAINT "AuctionShipmentBundle_buyerUserId_fkey" FOREIGN KEY ("buyerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionShipmentBundle" ADD CONSTRAINT "AuctionShipmentBundle_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionShipmentBundleItem" ADD CONSTRAINT "AuctionShipmentBundleItem_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "AuctionShipmentBundle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionShipmentBundleItem" ADD CONSTRAINT "AuctionShipmentBundleItem_auctionOrderId_fkey" FOREIGN KEY ("auctionOrderId") REFERENCES "AuctionOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;