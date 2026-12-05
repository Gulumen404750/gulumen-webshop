ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "coverImage" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "images" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "brand" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "size" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "color" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "conditionLabel" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "material" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "category" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "subcategory" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "defects" TEXT;
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "listingKind" TEXT NOT NULL DEFAULT 'user';
ALTER TABLE "AuctionListing" ADD COLUMN IF NOT EXISTS "shippingOptions" JSONB;

CREATE INDEX IF NOT EXISTS "AuctionListing_listingKind_status_idx" ON "AuctionListing"("listingKind", "status");
CREATE INDEX IF NOT EXISTS "AuctionListing_createdAt_idx" ON "AuctionListing"("createdAt");

CREATE TABLE IF NOT EXISTS "AuctionWatchlist" (
    "userId" TEXT NOT NULL,
    "listingId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuctionWatchlist_pkey" PRIMARY KEY ("userId","listingId")
);

ALTER TABLE "AuctionWatchlist" ADD CONSTRAINT "AuctionWatchlist_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AuctionWatchlist" ADD CONSTRAINT "AuctionWatchlist_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "AuctionListing"("id") ON DELETE CASCADE ON UPDATE CASCADE;