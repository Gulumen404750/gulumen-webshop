CREATE TABLE "MarketplaceDispute" (
    "id" TEXT NOT NULL,
    "auctionOrderId" TEXT,
    "listingId" TEXT,
    "reporterUserId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "adminNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MarketplaceDispute_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SellerRating" (
    "id" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "reviewerUserId" TEXT NOT NULL,
    "listingId" TEXT,
    "stars" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SellerRating_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MarketplaceDispute_status_createdAt_idx" ON "MarketplaceDispute"("status", "createdAt");
CREATE INDEX "MarketplaceDispute_reporterUserId_idx" ON "MarketplaceDispute"("reporterUserId");
CREATE INDEX "SellerRating_sellerProfileId_idx" ON "SellerRating"("sellerProfileId");
CREATE UNIQUE INDEX "SellerRating_listingId_reviewerUserId_key" ON "SellerRating"("listingId", "reviewerUserId");

ALTER TABLE "MarketplaceDispute" ADD CONSTRAINT "MarketplaceDispute_auctionOrderId_fkey" FOREIGN KEY ("auctionOrderId") REFERENCES "AuctionOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MarketplaceDispute" ADD CONSTRAINT "MarketplaceDispute_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "AuctionListing"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MarketplaceDispute" ADD CONSTRAINT "MarketplaceDispute_reporterUserId_fkey" FOREIGN KEY ("reporterUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SellerRating" ADD CONSTRAINT "SellerRating_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SellerRating" ADD CONSTRAINT "SellerRating_reviewerUserId_fkey" FOREIGN KEY ("reviewerUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SellerRating" ADD CONSTRAINT "SellerRating_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "AuctionListing"("id") ON DELETE SET NULL ON UPDATE CASCADE;